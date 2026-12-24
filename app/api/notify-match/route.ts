import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing Supabase env vars');
  }
  return createClient(url, key);
}

// Зар нь "санал болгох" (жолооч/унаа/ачаа авна) эсвэл "хайх" (зорчигч/ачаа илгээнэ) эсэхийг ялгах
function getListingSide(postType?: string | null): 'offer' | 'request' | 'unknown' {
  const t = (postType || '').toLowerCase();
  if (
    t.includes('жолооч') ||
    t.includes('унаа байна') ||
    t.includes('авна') ||
    t.includes('хүн авна') ||
    t.includes('ачаа авна') ||
    t.includes('driver')
  ) {
    return 'offer';
  }
  if (
    t.includes('зорчигч') ||
    t.includes('сууна') ||
    t.includes('илгээнэ') ||
    t.includes('ачаа байна') ||
    t.includes('хүн явна') ||
    t.includes('passenger') ||
    t.includes('cargo')
  ) {
    return 'request';
  }
  return 'unknown';
}

// Огноог ±1 өдрөөр шалгахад ашиглана
function isDateClose(dateA?: string | null, dateB?: string | null, maxDiffDays = 1): boolean {
  if (!dateA || !dateB) return false;
  const a = new Date(`${dateA}T00:00:00`).getTime();
  const b = new Date(`${dateB}T00:00:00`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return dateA === dateB;

  const diffDays = Math.abs(Math.floor((a - b) / (1000 * 60 * 60 * 24)));
  return diffDays <= maxDiffDays;
}

async function sendTelegramMessage(chatId: string, text: string) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return false;

  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
    }),
  });

  if (!res.ok) {
    console.error(`Telegram match notify failed for ${chatId}:`, await res.text());
    return false;
  }
  return true;
}

export async function POST(req: NextRequest) {
  try {
    const { listingId } = await req.json();
    if (!listingId) {
      return NextResponse.json({ ok: false, error: 'Missing listingId' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();

    // 1. Шинээр орсон зарын мэдээллийг авах
    const { data: newListing, error: newErr } = await supabaseAdmin
      .from('listings')
      .select('id, direction, post_type, travel_date, price, phone, seats_or_cargo, poster_telegram_chat_id')
      .eq('id', listingId)
      .eq('is_deleted', false)
      .maybeSingle();

    if (newErr || !newListing) {
      return NextResponse.json({ ok: false, error: 'Listing not found' }, { status: 404 });
    }

    const newSide = getListingSide(newListing.post_type);
    const dir = (newListing.direction || '').trim();
    if (!dir || newSide === 'unknown') {
      return NextResponse.json({ ok: true, matched: 0, reason: 'No direction or unknown post_type' });
    }

    // 2. Ижил чиглэлтэй, устгаагүй, Telegram ID-тай бусад заруудыг татах
    const { data: candidates, error: candErr } = await supabaseAdmin
      .from('listings')
      .select('id, direction, post_type, travel_date, poster_telegram_chat_id')
      .eq('is_deleted', false)
      .ilike('direction', dir)
      .not('poster_telegram_chat_id', 'is', null)
      .neq('id', newListing.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (candErr || !candidates) {
      return NextResponse.json({ ok: false, error: candErr?.message }, { status: 500 });
    }

    // 3. Эсрэг төрөл + ойролцоо огноо (±1 өдөр) + өөрөө өөр рүүгээ явуулахгүй байх шүүлт
    const notifiedChats = new Set<string>();
    const matches = [];

    for (const row of candidates) {
      const chatId = String(row.poster_telegram_chat_id || '');
      if (!chatId) continue;
      // Өөрөө өөрийнхөө зар руу мэдэгдэл явуулахгүй
      if (newListing.poster_telegram_chat_id && chatId === String(newListing.poster_telegram_chat_id)) {
        continue;
      }
      // Нэг хүнд олон зар нь таарсан ч 1 л удаа мэдэгдэл очно
      if (notifiedChats.has(chatId)) continue;

      const rowSide = getListingSide(row.post_type);
      const isOpposite =
        (newSide === 'offer' && rowSide === 'request') ||
        (newSide === 'request' && rowSide === 'offer');

      if (isOpposite && isDateClose(newListing.travel_date, row.travel_date, 1)) {
        notifiedChats.add(chatId);
        matches.push(row);
      }

      // Спамаас сэргийлж нэг зард хамгийн ихдээ 5 хүнд л мэдэгдэл явуулна
      if (matches.length >= 5) break;
    }

    // 4. Таарсан хүмүүсийн Telegram руу мессеж илгээх
    let sentCount = 0;
    const messageLines = [
      `🔔 Таны чиглэлд тохирох шинэ зар орлоо!`,
      `📍 Чиглэл: ${newListing.direction}`,
      newListing.post_type ? `🏷 Төрөл: ${newListing.post_type}` : null,
      newListing.travel_date ? `📅 Огноо: ${newListing.travel_date}` : null,
      newListing.seats_or_cargo ? `📦 Суудал/Ачаа: ${newListing.seats_or_cargo}` : null,
      newListing.price ? `💰 Үнэ: ${newListing.price}` : null,
      newListing.phone ? `📞 Утас: ${newListing.phone}` : null,
    ].filter(Boolean);

    const text = messageLines.join('\n');

    for (const m of matches) {
      const ok = await sendTelegramMessage(String(m.poster_telegram_chat_id), text);
      if (ok) sentCount++;
    }

    return NextResponse.json({
      ok: true,
      matched: matches.length,
      sent: sentCount,
    });
  } catch (err) {
    console.error('notify-match error:', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
