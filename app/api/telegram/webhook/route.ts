import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(url, key);
}

function normalizeMnPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('976') && digits.length === 11) {
    return digits.slice(3);
  }
  if (digits.startsWith('0') && digits.length === 9) {
    return digits.slice(1);
  }
  return digits.slice(-8);
}

function isSameMnPhone(a: string, b: string): boolean {
  const cleanA = normalizeMnPhone(a);
  const cleanB = normalizeMnPhone(b);
  if (!cleanA || !cleanB) return false;
  return cleanA === cleanB;
}

async function sendTelegramMessage(chatId: number | string, text: string, replyMarkup?: object) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return;
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    }),
  });
}

export async function POST(req: NextRequest) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const update = await req.json();
    const message = update?.message;

    if (!message) {
      return NextResponse.json({ ok: true });
    }

    const chatId = message.chat?.id;
    const text: string = message.text?.trim() || '';
    const contact = message.contact;

    if (!chatId) {
      return NextResponse.json({ ok: true });
    }

    if (text.startsWith('/start')) {
      const payload = text.replace('/start', '').trim();
      const listingId = payload.startsWith('verify_') ? payload.replace('verify_', '').trim() : '';

      if (listingId && !Number.isNaN(Number(listingId))) {
        await supabaseAdmin
          .from('listings')
          .update({ poster_telegram_chat_id: String(chatId) })
          .eq('id', Number(listingId));
      }

      await sendTelegramMessage(
        chatId,
        listingId
          ? `Утасны дугаараа баталгаажуулахын тулд доорх товчийг дарж дугаараа хуваалцана уу (0₮). Зар #${listingId}`
          : 'Утасны дугаараа баталгаажуулахын тулд доорх товчийг дарж дугаараа хуваалцана уу (0₮).',
        {
          keyboard: [
            [
              {
                text: '📱 Утасны дугаар хуваалцах',
                request_contact: true,
              },
            ],
          ],
          resize_keyboard: true,
          one_time_keyboard: true,
        }
      );

      return NextResponse.json({ ok: true });
    }

    if (contact?.phone_number) {
      const cleanPhone = normalizeMnPhone(contact.phone_number);
      const chatIdStr = String(chatId);

      const { error: verifyErr } = await supabaseAdmin
        .from('verified_phones')
        .upsert(
          {
            phone: cleanPhone,
            telegram_chat_id: chatIdStr,
            verified_at: new Date().toISOString(),
          },
          { onConflict: 'phone' }
        );

      if (verifyErr) {
        console.error('verified_phones upsert error:', verifyErr);
      }

      const { data: recentListings, error: fetchListingsErr } = await supabaseAdmin
        .from('listings')
        .select('id, phone, poster_telegram_chat_id')
        .order('id', { ascending: false })
        .limit(100);

      if (fetchListingsErr) {
        console.error('listings select error:', fetchListingsErr);
      }

      const matchedIds = (recentListings || [])
        .filter(
          (row) =>
            isSameMnPhone(row.phone || '', cleanPhone) ||
            String(row.poster_telegram_chat_id || '') === chatIdStr
        )
        .map((row) => row.id);

      if (matchedIds.length > 0) {
        const { error: updateListingsErr } = await supabaseAdmin
          .from('listings')
          .update({
            is_phone_verified: true,
            poster_telegram_chat_id: chatIdStr,
          })
          .in('id', matchedIds);

        if (updateListingsErr) {
          console.error('listings update error:', updateListingsErr);
        }
      }

      await sendTelegramMessage(
        chatId,
        `✓ ${cleanPhone} дугаар амжилттай баталгаажлаа! Таны заран дээр «✓ Утас баталгаажсан» тэмдэг идэвхжиж, хугацаа дуусахад сануулга ирнэ.`,
        {
          remove_keyboard: true,
        }
      );

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Telegram webhook error:', err);
    return NextResponse.json({ ok: true });
  }
}
