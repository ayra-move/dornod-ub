import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import { POPULAR_ROUTES } from '@/lib/routes';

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

type ListingDateStatus = {
  isExpired: boolean;
  isHidden: boolean;
  diffDays: number;
};

function getListingDateStatus(travelDateStr?: string | null): ListingDateStatus {
  if (!travelDateStr) {
    return { isExpired: false, isHidden: false, diffDays: 0 };
  }

  const parsed = new Date(`${travelDateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { isExpired: false, isHidden: false, diffDays: 0 };
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const travelStart = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();
  const diffDays = Math.floor((todayStart - travelStart) / (1000 * 60 * 60 * 24));

  return {
    isExpired: diffDays > 0,
    isHidden: diffDays >= 3,
    diffDays,
  };
}

function formatListingSummary(item: {
  direction?: string | null;
  travel_date?: string | null;
  post_type?: string | null;
}): string {
  const status = getListingDateStatus(item.travel_date);
  const statusLabel = status.isExpired ? '⏳ Хугацаа дууссан' : '🟢 Идэвхтэй';

  return [
    statusLabel,
    item.direction || 'Чиглэлгүй',
    item.travel_date ? `📅 ${item.travel_date}` : null,
    item.post_type ? `🏷 ${item.post_type}` : null,
  ]
    .filter(Boolean)
    .join(' | ');
}

async function telegramApi(method: string, body: Record<string, unknown>) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return;
  const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    console.error(`Telegram ${method} failed:`, await res.text());
  }
}

async function sendTelegramMessage(
  chatId: number | string,
  text: string,
  replyMarkup?: object
) {
  await telegramApi('sendMessage', {
    chat_id: chatId,
    text,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

async function editTelegramMessage(
  chatId: number | string,
  messageId: number,
  text: string,
  replyMarkup?: object
) {
  await telegramApi('editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text,
    reply_markup: replyMarkup ?? { inline_keyboard: [] },
  });
}

async function answerCallbackQuery(
  callbackQueryId: string,
  text?: string,
  showAlert = false
) {
  await telegramApi('answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
    show_alert: showAlert,
  });
}

export async function POST(req: NextRequest) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const update = await req.json();

    // 1. Inline товч дарах үед (зарыг баталгаажуулж soft delete хийх)
    const cq = update?.callback_query;
    if (cq) {
      const data: string = cq.data || '';
      const userId = String(cq.from?.id || '');
      const chatId = cq.message?.chat?.id;
      const messageId = cq.message?.message_id;

      if (data.startsWith('ask_del:')) {
        const listingId = data.replace('ask_del:', '');
        if (chatId && messageId) {
          await editTelegramMessage(
            chatId,
            messageId,
            'Энэ зарыг устгахдаа итгэлтэй байна уу?',
            {
              inline_keyboard: [
                [
                  { text: 'Тийм, устгах', callback_data: `confirm_del:${listingId}` },
                  { text: 'Болих', callback_data: `cancel_del:${listingId}` },
                ],
              ],
            }
          );
        }
        await answerCallbackQuery(cq.id);
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('cancel_del:')) {
        const listingId = data.replace('cancel_del:', '');
        const { data: item } = await supabaseAdmin
          .from('listings')
          .select('id, direction, travel_date, post_type')
          .eq('id', listingId)
          .eq('poster_telegram_chat_id', userId)
          .eq('is_deleted', false)
          .maybeSingle();

        if (chatId && messageId && item) {
          await editTelegramMessage(chatId, messageId, formatListingSummary(item), {
            inline_keyboard: [[{ text: '🗑 Устгах', callback_data: `ask_del:${item.id}` }]],
          });
        }
        await answerCallbackQuery(cq.id, 'Цуцлагдлаа');
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('confirm_del:')) {
        const listingId = data.replace('confirm_del:', '');
        const { data: updatedRows, error } = await supabaseAdmin
          .from('listings')
          .update({
            is_deleted: true,
            deleted_at: new Date().toISOString(),
          })
          .eq('id', listingId)
          .eq('poster_telegram_chat_id', userId)
          .eq('is_deleted', false)
          .select('id');

        if (error || !updatedRows || updatedRows.length === 0) {
          if (error) {
            console.error('Telegram soft-delete failed:', error);
          }
          await answerCallbackQuery(
            cq.id,
            'Устгах боломжгүй эсвэл аль хэдийн устсан байна.',
            true
          );
          return NextResponse.json({ ok: true });
        }

        revalidatePath('/');
        for (const route of POPULAR_ROUTES) {
          revalidatePath(`/${route.slug}`);
        }

        if (chatId && messageId) {
          await editTelegramMessage(chatId, messageId, '🗑 Зар сайт дээрээс устгагдлаа.');
        }
        await answerCallbackQuery(cq.id, 'Зар устлаа');
        return NextResponse.json({ ok: true });
      }

      await answerCallbackQuery(cq.id);
      return NextResponse.json({ ok: true });
    }

    // 2. Энгийн мессеж / команд
    const message = update?.message;
    if (!message) {
      return NextResponse.json({ ok: true });
    }

    const chatId = message.chat?.id;
    const fromId = String(message.from?.id ?? chatId ?? '');
    const text: string = message.text?.trim() || '';
    const contact = message.contact;

    if (!chatId) {
      return NextResponse.json({ ok: true });
    }

    if (text === '/my' || text.startsWith('/my@') || text === 'Миний зарууд') {
      const { data: rawListings, error } = await supabaseAdmin
        .from('listings')
        .select('id, direction, travel_date, post_type')
        .eq('poster_telegram_chat_id', fromId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(30);

      if (error) {
        await sendTelegramMessage(chatId, 'Заруудыг унших үед алдаа гарлаа.');
        return NextResponse.json({ ok: true });
      }

      const visibleListings = (rawListings || [])
        .map((item) => ({
          ...item,
          dateStatus: getListingDateStatus(item.travel_date),
        }))
        .filter((item) => !item.dateStatus.isHidden)
        .slice(0, 10);

      if (visibleListings.length === 0) {
        await sendTelegramMessage(
          chatId,
          'Танд одоогоор вэб дээр харагдаж буй зар олдсонгүй.'
        );
        return NextResponse.json({ ok: true });
      }

      const activeCount = visibleListings.filter((x) => !x.dateStatus.isExpired).length;
      const expiredCount = visibleListings.filter((x) => x.dateStatus.isExpired).length;

      await sendTelegramMessage(
        chatId,
        `Таны зарууд (${visibleListings.length}): 🟢 Идэвхтэй ${activeCount} · ⏳ Хугацаа дууссан ${expiredCount}`
      );

      for (const item of visibleListings) {
        await sendTelegramMessage(chatId, formatListingSummary(item), {
          inline_keyboard: [[{ text: '🗑 Устгах', callback_data: `ask_del:${item.id}` }]],
        });
      }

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
        await sendTelegramMessage(
          chatId,
          `1. verified_phones АЛДАА:\n${verifyErr.message}\ncleanPhone=${cleanPhone}`
        );
        return NextResponse.json({ ok: true });
      }

      const { data: recentListings, error: fetchErr } = await supabaseAdmin
        .from('listings')
        .select('id, phone, poster_telegram_chat_id')
        .eq('is_deleted', false)
        .order('id', { ascending: false })
        .limit(100);

      if (fetchErr) {
        await sendTelegramMessage(
          chatId,
          `2. listings УНШИХ АЛДАА:\n${fetchErr.message}`
        );
        return NextResponse.json({ ok: true });
      }

      const matchedIds = (recentListings || [])
        .filter((row) => isSameMnPhone(row.phone || '', cleanPhone))
        .map((row) => row.id);

      if (matchedIds.length === 0) {
        await sendTelegramMessage(
          chatId,
          `3. ТААРСАН ЗАР ОЛДСОНГҮЙ:\ncleanPhone=${cleanPhone}\nraw=${contact.phone_number}`
        );
        return NextResponse.json({ ok: true });
      }

      const { error: updateErr } = await supabaseAdmin
        .from('listings')
        .update({
          is_phone_verified: true,
          poster_telegram_chat_id: chatIdStr,
        })
        .in('id', matchedIds)
        .eq('is_deleted', false);

      if (updateErr) {
        await sendTelegramMessage(
          chatId,
          `4. listings UPDATE АЛДАА:\n${updateErr.message}`
        );
        return NextResponse.json({ ok: true });
      }

      revalidatePath('/');
      for (const route of POPULAR_ROUTES) {
        revalidatePath(`/${route.slug}`);
      }

      await sendTelegramMessage(
        chatId,
        `✓ ${cleanPhone} дугаар амжилттай баталгаажлаа! Шинэчлэгдсэн зар: ${matchedIds.join(', ')}`,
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
