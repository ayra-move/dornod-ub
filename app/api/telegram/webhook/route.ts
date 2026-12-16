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
  return digits.startsWith('976') && digits.length === 11 ? digits.slice(3) : digits;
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

    if (text.startsWith('/start')) {
      const payload = text.replace('/start', '').trim();
      const listingId = payload.startsWith('verify_') ? payload.replace('verify_', '').trim() : '';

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

      if (listingId) {
        await supabaseAdmin
          .from('listings')
          .update({ poster_telegram_chat_id: String(chatId) })
          .eq('id', Number(listingId));
      }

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

      await supabaseAdmin
        .from('listings')
        .update({
          is_phone_verified: true,
          poster_telegram_chat_id: chatIdStr,
        })
        .eq('phone', cleanPhone);

      await supabaseAdmin
        .from('listings')
        .update({
          is_phone_verified: true,
        })
        .eq('poster_telegram_chat_id', chatIdStr);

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
