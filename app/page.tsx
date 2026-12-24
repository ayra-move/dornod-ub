'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { POPULAR_ROUTES } from '@/lib/routes';
import ListingCard from '@/components/ListingCard';
import { isListingVisible, type Listing } from '@/lib/listingFilter';
interface BookingItem {
  id: number;
  listing_id: number;
  customer_phone: string;
  quantity: number;
  total_amount: number;
  fee_amount: number;
  payout_amount: number;
  payment_status: string;
  delivery_status: string | null;
  payout_status: string | null;
  delivery_code: string | null;
}

const REGIONS = [
  'Улаанбаатар',
  'Дорнод — Чойбалсан',
  'Архангай — Цэцэрлэг',
  'Баян-Өлгий — Өлгий',
  'Баянхонгор — Баянхонгор',
  'Булган — Булган',
  'Говь-Алтай — Алтай',
  'Говьсүмбэр — Чойр',
  'Дархан-Уул — Дархан',
  'Дорноговь — Сайншанд',
  'Дундговь — Мандалговь',
  'Завхан — Улиастай',
  'Орхон — Эрдэнэт',
  'Өвөрхангай — Арвайхээр',
  'Өмнөговь — Даланзадгад',
  'Сүхбаатар — Баруун-Урт',
  'Сэлэнгэ — Сүхбаатар',
  'Төв — Зуунмод',
  'Увс — Улаангом',
  'Ховд — Ховд',
  'Хөвсгөл — Мөрөн',
  'Хэнтий — Чингис',
];

const UB_AREAS = [
  'БЗД / Офицер / Амгалан',
  'Төв / 13-р хороолол / СБД',
  'ХУД / Яармаг / Нисэх',
  'ХУД / Зайсан / 120 мянгат',
  'СХД / 1-р хороолол / Драгон',
  'БГД / 3, 4-р хороолол',
  'Хаяг руу хүргэж өгнө / Тохиролцоно',
];

const ADMIN_MASTER_PIN = '9999';
const FEE_RATE = 0.1;
const CARGO_PAYMENT_MAINTENANCE = true;

function extractNumericPrice(rawPrice: string): number {
  const digitsOnly = rawPrice.replace(/[^\d]/g, '');
  const parsed = parseInt(digitsOnly, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatMnt(amount: number): string {
  return `${amount.toLocaleString('en-US')}₮`;
}

function formatDisplayPrice(rawPrice: string): string {
  const digitsOnly = rawPrice.replace(/[^\d]/g, '');
  if (!digitsOnly) return rawPrice;
  const num = parseInt(digitsOnly, 10);
  if (Number.isNaN(num)) return rawPrice;
  return `${num.toLocaleString('en-US')}₮`;
}

function generateDeliveryCode(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

function buildSmsHref(receiverPhone: string, code: string): string {
  const cleanPhone = receiverPhone.replace(/[^\d+]/g, '');
  const message = `Таны ачаа замд гарлаа. Ачаа хүлээж авахдаа жолоочид өгөх 4 оронтой код: ${code}`;
  return `sms:${cleanPhone}?body=${encodeURIComponent(message)}`;
}

export default function Home() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [todayStr, setTodayStr] = useState('');

  const [filterOrigin, setFilterOrigin] = useState('Бүгд');
  const [filterDestination, setFilterDestination] = useState('Бүгд');
  const [phoneFilter, setPhoneFilter] = useState('');
  const [filterType, setFilterType] = useState('Бүгд');
  const [, set] = useState('');
  const [showForm, setShowForm] = useState(false);

  // Санал хүсэлтийн хэсэг
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackPhone, setFeedbackPhone] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);

  //  хүргэлт баталгаажуулах хэсэг
  const [showVerifyPanel, setShowVerifyPanel] = useState(false);
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [verifying, setVerifying] = useState(false);

  const [origin, setOrigin] = useState('Дорнод — Чойбалсан');
  const [destination, setDestination] = useState('Улаанбаатар');
const [postType, setPostType] = useState('Жолооч');
  const [travelDate, setTravelDate] = useState('');
  const [seatCount, setSeatCount] = useState('3 суудалтай');
  const [cargoOption, setCargoOption] = useState('Ачаа авна (жижиг/дунд)');
  const [locationMode, setLocationMode] = useState<'ub' | 'custom'>('ub');
  const [ubArea, setUbArea] = useState(UB_AREAS[0]);
  const [customLocation, setCustomLocation] = useState('');
  const [price, setPrice] = useState('');
  const [phone, setPhone] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [note, setNote] = useState('');
const [submitting, setSubmitting] = useState(false);

  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [inputPin, setInputPin] = useState('');

  const [bookingListingId, setBookingListingId] = useState<number | null>(null);
  const [reportingId, setReportingId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState<string>('Хуурамч / Буруу мэдээлэл');
  const [customerPhone, setCustomerPhone] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [bookingQty, setBookingQty] = useState(1);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [createdCodeBanner, setCreatedCodeBanner] = useState<{
    listingId: number;
    code: string;
    total: number;
    receiverPhone: string;
  } | null>(null);
  const [justCreatedListing, setJustCreatedListing] = useState<{
    id: number;
    phone: string;
    direction: string;
    is_phone_verified: boolean;
  } | null>(null);

  function normalizeMnPhone(raw: string): string {
    const digits = String(raw || '').replace(/\D/g, '');
    return digits.startsWith('976') && digits.length === 11 ? digits.slice(3) : digits;
  }

  const fetchBookings = async () => {
    const { data, error } = await supabase
      .from('bookings')
      .select(
        'id, listing_id, customer_phone, quantity, total_amount, fee_amount, payout_amount, payment_status, delivery_status, payout_status, delivery_code'
      )
      .order('created_at', { ascending: false });

    if (!error && data) {
      setBookings(data);
    }
  };

  const fetchListings = async () => {
    setLoading(true);
    try {
      const twoDaysAgo = new Date();
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
      const cutoffDate = twoDaysAgo.toISOString().split('T')[0];

const { data, error } = await supabase
  .from('listings')
  .select('*')
  .eq('is_deleted', false)
  .is('deleted_at', null)
  .gte('travel_date', cutoffDate)
  .order('travel_date', { ascending: true });

      if (!error && data) {
        const today = new Date().toISOString().split('T')[0];
        const active = data.filter((item) => item.travel_date >= today);
        const expired = data.filter((item) => item.travel_date < today);
        setListings([...active, ...expired]);
      }
    } catch (err) {
      console.error('Failed to fetch listings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setTodayStr(new Date().toISOString().split('T')[0]);
    fetchListings();
    fetchBookings();
  }, []);

  const normalizeRegion = (raw: string) => {
    if (raw === 'УБ' || raw === 'Улаанбаатар') return 'Улаанбаатар';
    const found = REGIONS.find((r) => r === raw || r.startsWith(`${raw} —`));
    return found || raw;
  };

  const parseDirection = (dir: string) => {
    const parts = dir.split('->').map((s) => s.trim());
    return {
      origin: normalizeRegion(parts[0] || ''),
      destination: normalizeRegion(parts[1] || ''),
    };
  };

  const handleToggleForm = () => {
    const nextOpen = !showForm;
    setShowForm(nextOpen);
    if (nextOpen) {
      set('');
    }
  };

  const handleTypeChange = (newType: string) => {
    setPostType(newType);
    if (newType === 'Жолооч') {
      setSeatCount('3 суудалтай');
      setCargoOption('Ачаа авна (жижиг/дунд)');
    } else {
      setSeatCount('1 хүн явна');
      setCargoOption('Гар тээштэй');
    }
  };

  const handleOriginChange = (newOrigin: string) => {
    setOrigin(newOrigin);
    if (newOrigin === destination) {
      setDestination(newOrigin === 'Улаанбаатар' ? 'Дорнод — Чойбалсан' : 'Улаанбаатар');
    }
    if (newOrigin !== 'Улаанбаатар' && destination !== 'Улаанбаатар') {
      setLocationMode('custom');
    }
  };

  const handleDestinationChange = (newDest: string) => {
    setDestination(newDest);
    if (newDest === origin) {
      setOrigin(newDest === 'Улаанбаатар' ? 'Дорнод — Чойбалсан' : 'Улаанбаатар');
    }
    if (origin !== 'Улаанбаатар' && newDest !== 'Улаанбаатар') {
      setLocationMode('custom');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postType) {
      alert('Эхлээд зарын төрлөө сонгоно уу.');
      return;
    }
    if (origin === destination) {
      alert('Хаанаас болон Хаашаа чиглэл өөр байх ёстой.');
      return;
    }
    if (pinCode.trim().length !== 4) {
      alert('Зараа дараа нь устгах 4 оронтой тоо оруулна уу.');
      return;
    }

    setSubmitting(true);

    const combinedDetails =
      postType === 'Зорчигч' && seatCount === 'Зөвхөн ачаа илгээнэ'
        ? `Зөвхөн ачаа илгээнэ | ${cargoOption}`
        : `${seatCount} | ${cargoOption}`;

    const finalLocation =
      locationMode === 'ub' && (origin === 'Улаанбаатар' || destination === 'Улаанбаатар')
        ? ubArea
        : customLocation.trim() || null;

const formattedDirection = `${origin} -> ${destination}`;
    const cleanPhone = normalizeMnPhone(phone);

    const { data: verified } = await supabase
      .from('verified_phones')
      .select('telegram_chat_id')
      .eq('phone', cleanPhone)
      .maybeSingle();

    const isPhoneVerified = Boolean(verified);
    const posterChatId = verified?.telegram_chat_id ?? null;

const { data: createdRow, error } = await supabase
      .from('listings')
      .insert([
        {
          direction: formattedDirection,
          post_type: postType,
          travel_date: travelDate,
          seats_or_cargo: combinedDetails,
          location: finalLocation,
          price: price.trim(),
          phone: cleanPhone,
          pin_code: pinCode.trim(),
          note,
          is_phone_verified: isPhoneVerified,
          poster_telegram_chat_id: posterChatId,
        },
      ])
      .select('id, phone, direction, is_phone_verified')
      .single();

    setSubmitting(false);

    if (error || !createdRow) {
      const errMsg =
        error instanceof Error
          ? error.message
          : (error as { message?: string } | null)?.message || 'Тодорхойгүй алдаа';
      alert('Алдаа гарлаа: ' + errMsg);
      return;
    }

    // 👇 Smart Matching мэдэгдлийг ард (background) илгээх
    fetch('/api/notify-match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listingId: createdRow.id }),
    }).catch((err) => console.error('Match notification failed:', err));

    setShowForm(false);
    setPostType('');
    setPrice('');
    setPhone('');
    setPinCode('');
    setNote('');
    setCustomLocation('');
    setJustCreatedListing(createdRow);
    fetchListings();
  };

const handleDeleteListing = async (item: Listing, enteredPin: string) => {
  const trimmedPin = enteredPin.trim();
  if (trimmedPin === ADMIN_MASTER_PIN || (item.pin_code && trimmedPin === item.pin_code)) {
    const { error } = await supabase
      .from('listings')
      .update({
        is_deleted: true,
        deleted_at: new Date().toISOString(),
      })
      .eq('id', item.id);

    if (!error) {
      setDeletingId(null);
      setInputPin('');
      fetchListings();
      fetchBookings();
    } else {
      alert('Устгахад алдаа гарлаа: ' + error.message);
    }
  } else {
    alert('ПИН код буруу байна!');
  }
};

const handleCreateCargoBooking = async (e: React.FormEvent, item: Listing) => {
    e.preventDefault();
    if (CARGO_PAYMENT_MAINTENANCE) {
      alert('Ачааны төлбөрийн хэсэг түр засвартай байна. Тун удахгүй ажиллаж эхэлнэ.');
      return;
    }

const unitAmount = extractNumericPrice(String(item.price ?? ''));
    if (unitAmount <= 0) {
      alert('Энэ зарын үнэ тоон дүнгээр тодорхойгүй байна.');
      return;
    }
    if (!customerPhone.trim()) {
      alert('Холбогдох утасны дугаараа оруулна уу.');
      return;
    }

    const qty = Math.max(1, bookingQty);
    const totalAmount = unitAmount * qty;
    const feeAmount = Math.round(totalAmount * FEE_RATE);
    const payoutAmount = totalAmount - feeAmount;
    const deliveryCode = generateDeliveryCode();
    const savedReceiverPhone = receiverPhone.trim();

    setBookingSubmitting(true);
    const { error } = await supabase.from('bookings').insert([
      {
        listing_id: item.id,
        customer_phone: customerPhone.trim(),
        quantity: qty,
        unit_amount: unitAmount,
        total_amount: totalAmount,
        fee_amount: feeAmount,
        payout_amount: payoutAmount,
        cargo_type: 'cargo',
        payment_status: 'pending',
        delivery_status: 'waiting_pickup',
        payout_status: 'pending_payout',
        delivery_code: deliveryCode,
      },
    ]);
    setBookingSubmitting(false);

    if (!error) {
      setBookingListingId(null);
      setCustomerPhone('');
      setReceiverPhone('');
      setBookingQty(1);
      setCopiedCode(null);
      setCreatedCodeBanner({
        listingId: item.id,
        code: deliveryCode,
        total: totalAmount,
        receiverPhone: savedReceiverPhone,
      });
      fetchBookings();
    } else {
      alert('Захиалга үүсгэхэд алдаа гарлаа: ' + error.message);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      alert(`Хүлээн авах код: ${code}`);
    }
  };

  const handleDriverVerifyDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (CARGO_PAYMENT_MAINTENANCE) {
      alert('Ачааны хүргэлт баталгаажуулах систем түр засвартай байна. Тун удахгүй ажиллаж эхэлнэ.');
      return;
    }

    const code = verifyCodeInput.trim();
    if (code.length !== 4) {
      alert('Хүлээн авагчаас авсан 4 оронтой кодыг оруулна уу.');
      return;
    }

    setVerifying(true);
    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('delivery_code', code)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error || !data || data.length === 0) {
      setVerifying(false);
      alert('Энэ кодтой ачааны бүртгэл олдсонгүй. Кодоо дахин шалгана уу.');
      return;
    }

    const booking = data[0] as BookingItem;

    if (booking.delivery_status === 'delivered') {
      setVerifying(false);
      alert('Энэ ачаа өмнө нь "Хүргэгдсэн" гэж баталгаажсан байна.');
      return;
    }

    const { error: updateError } = await supabase
      .from('bookings')
      .update({ delivery_status: 'delivered' })
      .eq('id', booking.id);

    setVerifying(false);
    if (!updateError) {
      setVerifyCodeInput('');
      setShowVerifyPanel(false);
      fetchBookings();
      alert(
        `Амжилттай баталгаажлаа!\nАчаа "Хүргэгдсэн" төлөвт орлоо.\nЖолоочид шилжих дүн: ${formatMnt(booking.payout_amount)}`
      );
    } else {
      alert('Баталгаажуулахад алдаа гарлаа: ' + updateError.message);
    }
  };

  const handleMarkPaid = async (bookingId: number) => {
    if (CARGO_PAYMENT_MAINTENANCE) return;
    const { error } = await supabase
      .from('bookings')
      .update({ payment_status: 'paid', delivery_status: 'in_transit' })
      .eq('id', bookingId);

    if (!error) {
      fetchBookings();
    } else {
      alert('Төлөв шинэчлэхэд алдаа гарлаа: ' + error.message);
    }
  };

  const handleMarkPayoutDone = async (bookingId: number) => {
    if (CARGO_PAYMENT_MAINTENANCE) return;
    const { error } = await supabase
      .from('bookings')
      .update({ delivery_status: 'delivered', payout_status: 'payout_done' })
      .eq('id', bookingId);

    if (!error) {
      fetchBookings();
    } else {
      alert('Шилжүүлгийн төлөв шинэчлэхэд алдаа гарлаа: ' + error.message);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackMessage.trim()) {
      alert('Санал эсвэл хүсэлтээ бичнэ үү.');
      return;
    }

    setFeedbackSubmitting(true);
    const { error } = await supabase.from('feedback').insert([
      {
        message: feedbackMessage.trim(),
        phone: feedbackPhone.trim() || null,
      },
    ]);
    setFeedbackSubmitting(false);

    if (!error) {
      setFeedbackMessage('');
      setFeedbackPhone('');
      setFeedbackSent(true);
      setTimeout(() => {
        setFeedbackSent(false);
        setShowFeedback(false);
      }, 2000);
    } else {
      alert('Санал илгээхэд алдаа гарлаа: ' + error.message);
    }
};

const filteredListings = listings.filter((item) => {
    const parsed = parseDirection(item.direction);
    const matchOrigin = filterOrigin === 'Бүгд' || parsed.origin === filterOrigin;
    const matchDest = filterDestination === 'Бүгд' || parsed.destination === filterDestination;
    const matchType =
      filterType === 'Бүгд' ||
      item.post_type === filterType ||
      (filterType === 'Жолооч' && item.post_type.startsWith('Жолооч')) ||
      (filterType === 'Зорчигч' && item.post_type.startsWith('Зорчигч'));
    const cleanPhoneFilter = phoneFilter.replace(/\D/g, '');
    const matchPhone =
      !cleanPhoneFilter ||
      (item.phone || '').replace(/\D/g, '').includes(cleanPhoneFilter);
    return matchOrigin && matchDest && matchType && matchPhone && isListingVisible(item);
  });

  const getBadgeStyle = (type: string) => {
    if (type.startsWith('Жолооч')) return 'bg-emerald-100 text-emerald-800';
    if (type === 'Ачаа илгээх') return 'bg-purple-100 text-purple-800';
    return 'bg-orange-100 text-orange-800';
  };

  const involvesUB = origin === 'Улаанбаатар' || destination === 'Улаанбаатар';

return (
    <main className="min-h-screen bg-gray-50 text-gray-900 pb-12">
      <header className="bg-blue-700 text-white py-5 px-4 shadow-md">
        <div className="max-w-3xl mx-auto flex flex-wrap justify-between items-center gap-3">
          <div>
            <h1 className="text-xl font-bold">Орон нутаг - УБ (Унаа- Ачаа)</h1>
            <p className="text-xs text-blue-100 mt-0.5">
              Орон нутаг болон Улаанбаатарын жолооч, зорчигч, ачааг холбох самбар
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowFeedback(!showFeedback);
                setFeedbackSent(false);
              }}
              className="bg-white/15 hover:bg-white/25 text-white font-semibold px-3 py-2 rounded-lg text-xs sm:text-sm transition"
            >
              {showFeedback ? 'Хаах' : 'Санал хүсэлт'}
            </button>
            <button
              type="button"
              onClick={handleToggleForm}
              className="bg-amber-400 hover:bg-amber-500 text-gray-900 font-semibold px-4 py-2 rounded-lg text-xs sm:text-sm transition"
            >
              {showForm ? 'Хаах' : '+ Зар нэмэх'}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-gray-500">
            Түгээмэл чиглэл:
          </span>
          {POPULAR_ROUTES.map((route) => (
            <Link
              key={route.slug}
              href={`/${route.slug}`}
              className="text-xs bg-white border border-gray-200 hover:border-blue-500 hover:text-blue-700 text-gray-700 px-3 py-1.5 rounded-full transition"
            >
              {route.from} → {route.to}
            </Link>
          ))}
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 mt-6">
        {showFeedback && (
          <form
            onSubmit={handleFeedbackSubmit}
            className="bg-white p-5 rounded-xl shadow-md mb-6 border border-blue-100 space-y-3"
          >
            <div>
              <h2 className="font-bold text-base">Санал хүсэлт илгээх</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Сайтыг сайжруулах санал, нэмэх чиглэл эсвэл сэтгэгдлээ үлдээгээрэй.
              </p>
            </div>

            {feedbackSent ? (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium p-3 rounded-lg">
                Таны санал хүсэлт амжилттай илгээгдлээ. Баярлалаа!
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium mb-1">Санал / Хүсэлт *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Жишээ: Ачаа илгээх зарын шүүлтүүр илүү тодорхой байвал зүгээр..."
                    value={feedbackMessage}
                    onChange={(e) => setFeedbackMessage(e.target.value)}
                    className="w-full border rounded-lg p-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Утасны дугаар (заавал биш)
                  </label>
                  <input
                    type="tel"
                    placeholder="Хэрэв хариу өгөх бол утасны дугаараа үлдээнэ үү"
                    value={feedbackPhone}
                    onChange={(e) => setFeedbackPhone(e.target.value)}
                    className="w-full border rounded-lg p-2.5 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFeedback(false)}
                    className="text-xs text-gray-600 px-3 py-2 rounded-lg border bg-white"
                  >
                    Болих
                  </button>
                  <button
                    type="submit"
                    disabled={feedbackSubmitting}
                    className="bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold px-4 py-2 rounded-lg transition"
                  >
                    {feedbackSubmitting ? 'Илгээж байна...' : 'Илгээх'}
                  </button>
                </div>
              </>
            )}
          </form>
        )}

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="bg-white p-5 rounded-xl shadow-md mb-6 border border-blue-100 space-y-4"
          >
            <h2 className="font-bold text-lg border-b pb-2">Шинэ зар оруулах</h2>

            <div>
              <label className="block text-sm font-medium mb-1.5">
                Зар оруулах төрөл *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    value: 'Жолооч',
                    title: 'Хүн/Ачаа тээвэрлэнэ',
                  },
                  {
                    value: 'Зорчигч',
                    title: 'Унаа хайж байна/ачаа илгээнэ',
                  },
                ].map((tab) => (
                  <button
                    type="button"
                    key={tab.value}
                    onClick={() => handleTypeChange(tab.value)}
                    className={`py-3 px-3 rounded-lg text-sm font-semibold border text-left sm:text-center transition ${
                      postType === tab.value
                        ? 'bg-blue-700 text-white border-blue-700 shadow-sm'
                        : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100'
                    }`}
                  >
                    {tab.title}
                  </button>
                ))}
              </div>
            </div>

            {postType && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-sm font-medium mb-1">Хаанаас *</label>
                    <select
                      value={origin}
                      onChange={(e) => handleOriginChange(e.target.value)}
                      className="w-full border rounded-lg p-2.5 bg-white"
                    >
                      {REGIONS.map((region) => (
                        <option key={region} value={region}>
                          {region}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Хаашаа *</label>
                    <select
                      value={destination}
                      onChange={(e) => handleDestinationChange(e.target.value)}
                      className="w-full border rounded-lg p-2.5 bg-white"
                    >
                      {REGIONS.map((region) => (
                        <option key={region} value={region}>
                          {region}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Хөдлөх огноо *</label>
                    <input
                      type="date"
                      required
                      value={travelDate}
                      onChange={(e) => setTravelDate(e.target.value)}
                      className="w-full border rounded-lg p-2.5"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      {postType === 'Жолооч'
                        ? 'Сул суудлын тоо'
                        : 'Зорчигч / Илгээмжийн төрөл'}
                    </label>
                    <select
                      value={seatCount}
                      onChange={(e) => setSeatCount(e.target.value)}
                      className="w-full border rounded-lg p-2.5 bg-white"
                    >
                      {postType === 'Жолооч' ? (
                        <>
                          <option value="1 суудалтай">1 суудалтай</option>
                          <option value="2 суудалтай">2 суудалтай</option>
                          <option value="3 суудалтай">3 суудалтай</option>
                          <option value="4 суудалтай">4 суудалтай</option>
                          <option value="Суудал дүүрсэн (зөвхөн ачаа)">
                            Суудал дүүрсэн (зөвхөн ачаа авна)
                          </option>
                        </>
                      ) : (
                        <>
                          <option value="1 хүн явна">1 хүн явна</option>
                          <option value="2 хүн явна">2 хүн явна</option>
                          <option value="3 хүн явна">3 хүн явна</option>
                          <option value="4+ хүн явна">4+ хүн явна</option>
                          <option value="Зөвхөн ачаа илгээнэ">
                            Зөвхөн ачаа илгээнэ (хүн явахгүй)
                          </option>
                        </>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      {postType === 'Жолооч' ? 'Ачааны боломж' : 'Ачааны хэмжээ'}
                    </label>
                    <select
                      value={cargoOption}
                      onChange={(e) => setCargoOption(e.target.value)}
                      className="w-full border rounded-lg p-2.5 bg-white"
                    >
                      {postType === 'Жолооч' ? (
                        <>
                          <option value="Ачаа авна (жижиг/дунд)">
                            Ачаа авна (жижиг/дунд)
                          </option>
                          <option value="Их хэмжээний ачаа авна">
                            Их хэмжээний ачаа авна
                          </option>
                          <option value="Зөвхөн гар тээштэй хүн авна">
                            Зөвхөн гар тээштэй хүн авна
                          </option>
                        </>
                      ) : (
                        <>
                          <option value="Гар тээштэй">Гар тээштэй</option>
                          <option value="Бичиг баримт / Жижиг илгээмж">
                            Бичиг баримт / Жижиг илгээмж
                          </option>
                          <option value="1-2 цүнх / хайрцаг ачаа">
                            1-2 цүнх / хайрцаг ачаа
                          </option>
                          <option value="3+ хайрцаг / Том оврын ачаа">
                            3+ хайрцаг / Том оврын ачаа
                          </option>
                        </>
                      )}
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-sm font-medium">
                        {involvesUB ? 'УБ дахь байршил' : 'Уулзах / авах байршил'}
                      </label>
                      {involvesUB && (
                        <button
                          type="button"
                          onClick={() =>
                            setLocationMode(locationMode === 'ub' ? 'custom' : 'ub')
                          }
                          className="text-xs text-blue-700 underline"
                        >
                          {locationMode === 'ub'
                            ? 'Өөр байршил бичих'
                            : 'УБ бүсээс сонгох'}
                        </button>
                      )}
                    </div>

                    {involvesUB && locationMode === 'ub' ? (
                      <select
                        value={ubArea}
                        onChange={(e) => setUbArea(e.target.value)}
                        className="w-full border rounded-lg p-2.5 bg-white"
                      >
                        {UB_AREAS.map((area) => (
                          <option key={area} value={area}>
                            {area}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        placeholder="Жишээ: Чойбалсан төв / Сүхбаатар сум"
                        value={customLocation}
                        onChange={(e) => setCustomLocation(e.target.value)}
                        className="w-full border rounded-lg p-2.5"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Утасны дугаар *</label>
                    <input
                      type="tel"
                      required
                      placeholder="Жишээ: 8811XXXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full border rounded-lg p-2.5"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Устгах 4 оронтой код *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      required
                      placeholder="Жишээ: 1234 (Суудал дүүрвэл устгах код)"
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                      className="w-full border rounded-lg p-2.5"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium mb-1">
                      {postType === 'Жолооч'
                        ? 'Үнэ (Заавал оруулна) *'
                        : 'Санал болгох үнэ (Заавал оруулна) *'}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Жишээ: 50000"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full border rounded-lg p-2.5"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium mb-1">Нэмэлт тайлбар</label>
                    <input
                      type="text"
                      placeholder="Жишээ: Өглөө 07:00 цагт хөдөлнө, Prius 30"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="w-full border rounded-lg p-2.5"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-blue-700 hover:bg-blue-800 text-white font-semibold py-3 rounded-lg transition"
                >
                  {submitting ? 'Нийтэлж байна...' : 'Зар нийтлэх'}
                </button>
              </>
            )}
          </form>
        )}

        <div className="bg-white p-3.5 rounded-xl shadow-sm border border-gray-200 mb-5 flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-gray-500">Хаанаас:</span>
            <select
              value={filterOrigin}
              onChange={(e) => setFilterOrigin(e.target.value)}
              className="border rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white"
            >
              <option value="Бүгд">Бүгд</option>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-gray-500">Хаашаа:</span>
            <select
              value={filterDestination}
              onChange={(e) => setFilterDestination(e.target.value)}
              className="border rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white"
            >
              <option value="Бүгд">Бүгд</option>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
</div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-gray-500">Төрөл:</span>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="border rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white"
            >
              <option value="Бүгд">Бүгд</option>
              <option value="Жолооч">Жолооч (Унаа/Ачаа)</option>
              <option value="Зорчигч">Зорчигч / Ачаа илгээх</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-gray-500">Утас:</span>
            <input
              type="tel"
              value={phoneFilter}
              onChange={(e) => setPhoneFilter(e.target.value)}
              placeholder="Дугаараар хайх..."
              className="border rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white w-36 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

{loading ? (
          <div className="text-center py-10 text-gray-500 text-sm">Зарууд ачааллаж байна...</div>
        ) : filteredListings.length === 0 ? (
          <div className="bg-white rounded-xl p-8 text-center text-gray-500 text-sm border border-gray-200">
            Одоогоор тохирох зар алга байна.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredListings
              .filter(isListingVisible)
              .map((item) => {
                const isExpired = todayStr !== '' && item.travel_date < todayStr;

                return (
                  <ListingCard
                    key={item.id}
                    item={item}
                    isExpired={isExpired}
                    onReported={(id) => {
                      setListings((prev) =>
                        prev.map((row) =>
                          row.id === id
                            ? { ...row, report_count: (row.report_count ?? 0) + 1 }
                            : row
                        )
                      );
                    }}
                    onDelete={(target, enteredPin) => handleDeleteListing(target, enteredPin)}
                  />
                );
              })}
          </div>
        )}

        {justCreatedListing && !justCreatedListing.is_phone_verified && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                ✓ Зар амжилттай нийтлэгдлээ
              </div>
              <h3 className="mt-2 text-lg font-bold text-slate-900">
                Утасны дугаараа Telegram-аар баталгаажуулах уу?
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Баталгаажуулснаар таны заран дээр{' '}
                <span className="font-semibold text-emerald-700">«✓ Утас баталгаажсан»</span>{' '}
                тэмдэг гарч, зартай холбоотой мэдэгдэл Telegram-аар хүлээн авах боломжтой.
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                <a
                  href={`https://t.me/${process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME}?start=verify_${justCreatedListing.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setJustCreatedListing(null)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-600"
                >
                  Telegram-аар баталгаажуулах
                </a>
                <button
                  type="button"
                  onClick={() => setJustCreatedListing(null)}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Дараа болъё
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
