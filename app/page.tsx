'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface Listing {
  id: number;
  created_at: string;
  direction: string;
  post_type: string;
  travel_date: string;
  seats_or_cargo: string;
  location: string | null;
  price: string;
  phone: string;
  note: string;
  pin_code: string | null;
}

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
  const [filterType, setFilterType] = useState('Бүгд');
  const [showForm, setShowForm] = useState(false);

  // Санал хүсэлтийн хэсэг
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackPhone, setFeedbackPhone] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);

  // Жолооч хүргэлт баталгаажуулах хэсэг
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

  const handleTypeChange = (newType: string) => {
    setPostType(newType);
    if (newType === 'Жолооч') {
      setSeatCount('3 суудалтай');
      setCargoOption('Ачаа авна (жижиг/дунд)');
    } else if (newType === 'Зорчигч') {
      setSeatCount('1 хүн явна');
      setCargoOption('Гар тээштэй');
    } else {
      setSeatCount('');
      setCargoOption('1-2 хайрцаг / цүнх ачаа');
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
      postType === 'Ачаа илгээх'
        ? cargoOption
        : `${seatCount} | ${cargoOption}`;

    const finalLocation =
      locationMode === 'ub' && (origin === 'Улаанбаатар' || destination === 'Улаанбаатар')
        ? ubArea
        : customLocation.trim() || null;

    const formattedDirection = `${origin} -> ${destination}`;

    const { error } = await supabase.from('listings').insert([
      {
        direction: formattedDirection,
        post_type: postType,
        travel_date: travelDate,
        seats_or_cargo: combinedDetails,
        location: finalLocation,
        price: price.trim(),
        phone,
        pin_code: pinCode.trim(),
        note,
      },
    ]);

    setSubmitting(false);
    if (!error) {
      setShowForm(false);
      setPrice('');
      setPhone('');
      setPinCode('');
      setNote('');
      setCustomLocation('');
      fetchListings();
    } else {
      alert('Алдаа гарлаа: ' + error.message);
    }
  };

  const handleDeleteListing = async (item: Listing) => {
    const trimmedPin = inputPin.trim();
    if (trimmedPin === ADMIN_MASTER_PIN || (item.pin_code && trimmedPin === item.pin_code)) {
      const { error } = await supabase.from('listings').delete().eq('id', item.id);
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

    const unitAmount = extractNumericPrice(item.price);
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
    return matchOrigin && matchDest && matchType;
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
              onClick={() => setShowVerifyPanel(!showVerifyPanel)}
              className="bg-emerald-500/80 hover:bg-emerald-600/80 text-white font-semibold px-3 py-2 rounded-lg text-xs sm:text-sm transition"
            >
              {showVerifyPanel ? 'Хаах' : 'Хүргэлт баталгаажуулах (Түр засвартай)'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(!showForm)}
              className="bg-amber-400 hover:bg-amber-500 text-gray-900 font-semibold px-4 py-2 rounded-lg text-xs sm:text-sm transition"
            >
              {showForm ? 'Хаах' : '+ Зар нэмэх'}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 mt-6">
        {CARGO_PAYMENT_MAINTENANCE && (
          <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-xl p-3.5 mb-5 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-bold">Түр засвартай:</span> Ачааны онлайн төлбөр болон хүргэлт баталгаажуулах хэсэг тун удахгүй идэвхжинэ. Одоогоор зарын мэдээлэл болон утасны холболтоор туршиж болно.
            </div>
            <span className="text-xs font-semibold bg-amber-200/80 text-amber-900 px-2.5 py-1 rounded-md">
              Тун удахгүй
            </span>
          </div>
        )}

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

        {showVerifyPanel && (
          <form
            onSubmit={handleDriverVerifyDelivery}
            className="bg-emerald-50/70 border border-emerald-200 p-4 rounded-xl shadow-sm mb-6 space-y-3 opacity-85"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base text-emerald-950">
                  Жолооч: Ачаа хүргэлт баталгаажуулах
                </h2>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Түр засвартай — тун удахгүй ажиллаж эхэлнэ. Хүлээн авагчаас авах 4 оронтой кодоор хүргэлт баталгаажна.
                </p>
              </div>
              <span className="text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-1 rounded">
                Түр засвартай • Тун удахгүй
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                disabled={CARGO_PAYMENT_MAINTENANCE}
                placeholder="4 оронтой код (жнь: 5824)"
                value={verifyCodeInput}
                onChange={(e) => setVerifyCodeInput(e.target.value.replace(/\D/g, ''))}
                className="border border-emerald-300 rounded-lg px-3 py-2 text-sm bg-white w-52 font-semibold tracking-widest text-center disabled:bg-gray-100 disabled:text-gray-400"
              />
              <button
                type="submit"
                disabled={verifying || CARGO_PAYMENT_MAINTENANCE}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {CARGO_PAYMENT_MAINTENANCE
                  ? 'Түр засвартай'
                  : verifying
                  ? 'Шалгаж байна...'
                  : 'Хүргэсэн гэж баталгаажуулах'}
              </button>
            </div>
          </form>
        )}

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="bg-white p-5 rounded-xl shadow-md mb-6 border border-blue-100 space-y-4"
          >
            <h2 className="font-bold text-lg border-b pb-2">Шинэ зар оруулах</h2>

            <div>
              <label className="block text-sm font-medium mb-1.5">Та хэн бэ? *</label>
              <div className="grid grid-cols-3 gap-2">
                {['Жолооч', 'Зорчигч', 'Ачаа илгээх'].map((tab) => (
                  <button
                    type="button"
                    key={tab}
                    onClick={() => handleTypeChange(tab)}
                    className={`py-2.5 px-2 rounded-lg text-sm font-semibold border transition ${
                      postType === tab
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

              {postType !== 'Ачаа илгээх' && (
                <div>
                  <label className="block text-sm font-medium mb-1">
                    {postType === 'Жолооч' ? 'Сул суудлын тоо' : 'Хэдэн хүн явах вэ?'}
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
                        <option value="Суудал дүүрсэн (зөвхөн ачаа)">Суудал дүүрсэн (зөвхөн ачаа)</option>
                      </>
                    ) : (
                      <>
                        <option value="1 хүн явна">1 хүн явна</option>
                        <option value="2 хүн явна">2 хүн явна</option>
                        <option value="3 хүн явна">3 хүн явна</option>
                        <option value="4+ хүн явна">4+ хүн явна</option>
                      </>
                    )}
                  </select>
                </div>
              )}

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
                      <option value="Ачаа авна (жижиг/дунд)">Ачаа авна (жижиг/дунд)</option>
                      <option value="Их хэмжээний ачаа авна">Их хэмжээний ачаа авна</option>
                      <option value="Зөвхөн гар тээштэй хүн авна">Зөвхөн гар тээштэй хүн авна</option>
                    </>
                  ) : postType === 'Зорчигч' ? (
                    <>
                      <option value="Гар тээштэй">Гар тээштэй</option>
                      <option value="1-2 цүнх / хайрцаг ачаатай">1-2 цүнх / хайрцаг ачаатай</option>
                      <option value="Их ачаатай">Их ачаатай</option>
                    </>
                  ) : (
                    <>
                      <option value="Бичиг баримт / Жижиг илгээмж">Бичиг баримт / Жижиг илгээмж</option>
                      <option value="1-2 хайрцаг / цүнх ачаа">1-2 хайрцаг / цүнх ачаа</option>
                      <option value="3+ хайрцаг / Том оврын ачаа">3+ хайрцаг / Том оврын ачаа</option>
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
                      {locationMode === 'ub' ? 'Өөр байршил бичих' : 'УБ бүсээс сонгох'}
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
          </form>
        )}

        <div className="bg-white p-3.5 rounded-xl shadow-sm border border-gray-200 mb-5 flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-gray-500">Хаанаас:</span>
            <select
              value={filterOrigin}
              onChange={(e) => setFilterOrigin(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg text-sm border border-gray-300 bg-white"
            >
              <option value="Бүгд">Бүгд</option>
              {REGIONS.map((region) => (
                <option key={region} value={region}>
                  {region}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-gray-500">Хаашаа:</span>
            <select
              value={filterDestination}
              onChange={(e) => setFilterDestination(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg text-sm border border-gray-300 bg-white"
            >
              <option value="Бүгд">Бүгд</option>
              {REGIONS.map((region) => (
                <option key={region} value={region}>
                  {region}
                </option>
              ))}
            </select>
          </div>

          {(filterOrigin !== 'Бүгд' || filterDestination !== 'Бүгд') && (
            <button
              type="button"
              onClick={() => {
                setFilterOrigin('Бүгд');
                setFilterDestination('Бүгд');
              }}
              className="text-xs text-blue-700 hover:underline px-1.5"
            >
              Цэвэрлэх
            </button>
          )}

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="ml-auto px-3 py-1.5 rounded-lg text-sm border border-gray-300 bg-white"
          >
            <option value="Бүгд">Бүх төрөл</option>
            <option value="Жолооч">Зөвхөн Жолооч</option>
            <option value="Зорчигч">Зөвхөн Зорчигч</option>
            <option value="Ачаа илгээх">Зөвхөн Ачаа илгээх</option>
          </select>
        </div>

        {loading ? (
          <p className="text-center text-gray-500 py-10">Уншиж байна...</p>
        ) : filteredListings.length === 0 ? (
          <div className="text-center bg-white p-8 rounded-xl border text-gray-500">
            Одоогоор энэ чиглэлд зар алга байна. Эхний зарыг та оруулаарай!
          </div>
        ) : (
          <div className="space-y-3">
            {filteredListings.map((item) => {
              const isExpired = todayStr ? item.travel_date < todayStr : false;
              const unitAmount = extractNumericPrice(item.price);
              const previewTotal = unitAmount * Math.max(1, bookingQty);
              const itemBookings = bookings.filter((b) => b.listing_id === item.id);
              const canBookCargo =
                !isExpired &&
                (item.post_type === 'Ачаа илгээх' ||
                  item.seats_or_cargo.toLowerCase().includes('ачаа'));

              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-xl border transition ${
                    isExpired
                      ? 'bg-gray-100 border-gray-200 opacity-65'
                      : 'bg-white shadow-sm border-gray-200'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-md ${
                          isExpired
                            ? 'bg-gray-200 text-gray-600'
                            : getBadgeStyle(item.post_type)
                        }`}
                      >
                        {item.post_type}
                      </span>
                      <span
                        className={`font-bold text-sm ${
                          isExpired ? 'text-gray-600' : 'text-blue-700'
                        }`}
                      >
                        {item.direction}
                      </span>
                    </div>

                    {isExpired ? (
                      <span className="text-xs font-bold bg-red-100 text-red-700 px-2.5 py-1 rounded-md">
                        Хугацаа дууссан ({item.travel_date})
                      </span>
                    ) : (
                      <span className="text-xs font-semibold bg-gray-100 px-2.5 py-1 rounded-md text-gray-700">
                        Огноо: {item.travel_date}
                      </span>
                    )}
                  </div>

                  <p className="mt-3 font-semibold text-base">{item.seats_or_cargo}</p>

                  {item.location && (
                    <p
                      className={`text-sm inline-block px-2.5 py-0.5 rounded mt-1.5 font-medium ${
                        isExpired
                          ? 'text-gray-600 bg-gray-200'
                          : 'text-blue-800 bg-blue-50'
                      }`}
                    >
                      Байршил: {item.location}
                    </p>
                  )}

                  {item.note && <p className="text-sm text-gray-600 mt-1.5">{item.note}</p>}

                  {createdCodeBanner && createdCodeBanner.listingId === item.id && (
                    <div className="mt-3 bg-emerald-50 border border-emerald-300 rounded-lg p-3 text-xs space-y-2">
                      <div className="font-bold text-emerald-950 text-sm">
                        Ачааны төлбөр бүртгэгдлээ ({formatMnt(createdCodeBanner.total)})
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-emerald-900">Хүлээн авах код:</span>
                        <span className="font-bold text-base tracking-widest bg-white px-2.5 py-0.5 rounded border border-emerald-300">
                          {createdCodeBanner.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(createdCodeBanner.code)}
                          className="bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-semibold px-2.5 py-1 rounded"
                        >
                          {copiedCode === createdCodeBanner.code ? 'Хуулагдлаа' : 'Код хуулах'}
                        </button>
                        <a
                          href={buildSmsHref(createdCodeBanner.receiverPhone, createdCodeBanner.code)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-3 py-1 rounded"
                        >
                          {createdCodeBanner.receiverPhone
                            ? `${createdCodeBanner.receiverPhone} руу SMS илгээх`
                            : 'SMS-ээр код илгээх'}
                        </a>
                      </div>
                      <p className="text-emerald-800">
                        Энэ 4 оронтой кодыг ачаа хүлээж авах хүндээ илгээгээрэй. Жолооч ачаа хүргэсний дараа энэ кодоор баталгаажуулна.
                      </p>
                    </div>
                  )}

                  {itemBookings.length > 0 && (
                    <div className="mt-3 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-2 opacity-80">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800">
                          Ачааны төлбөр ба хүргэлтийн төлөв ({itemBookings.length})
                        </span>
                        <span className="text-[11px] font-semibold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                          Түр засвартай
                        </span>
                      </div>
                      {itemBookings.map((b) => {
                        const isPaid = b.payment_status === 'paid';
                        const isDelivered = b.delivery_status === 'delivered';
                        const isPaidOut = b.payout_status === 'payout_done';

                        return (
                          <div
                            key={b.id}
                            className="bg-white border border-slate-200 rounded-md p-2.5 flex flex-wrap justify-between items-center gap-2"
                          >
                            <div className="space-y-1 text-slate-700">
                              <div className="font-medium">
                                Илгээгч: {b.customer_phone} ({b.quantity} ширхэг) — Төлбөр: {formatMnt(b.total_amount)}
                              </div>
                              <div>
                                Шимтгэл 10%: {formatMnt(b.fee_amount)} | Жолоочид (90%):{' '}
                                <span className="font-semibold text-emerald-700">
                                  {formatMnt(b.payout_amount)}
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                <span
                                  className={`px-2 py-0.5 rounded font-semibold ${
                                    isPaid
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {isPaid ? 'Төлбөр төлөгдсөн' : 'Төлбөр хүлээгдэж буй'}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded font-semibold ${
                                    isDelivered
                                      ? 'bg-teal-100 text-teal-800'
                                      : 'bg-gray-100 text-gray-700'
                                  }`}
                                >
                                  {isDelivered ? 'Хүргэгдсэн' : 'Хүргэлт хүлээгдэж буй'}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded font-semibold ${
                                    isPaidOut
                                      ? 'bg-blue-100 text-blue-800'
                                      : 'bg-gray-100 text-gray-700'
                                  }`}
                                >
                                  {isPaidOut ? 'Жолоочид шилжүүлсэн' : 'Шилжүүлээгүй'}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {!isPaid && (
                                <button
                                  type="button"
                                  disabled={CARGO_PAYMENT_MAINTENANCE}
                                  onClick={() => handleMarkPaid(b.id)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-2.5 py-1.5 rounded disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed"
                                >
                                  Төлбөр төлөгдсөн
                                </button>
                              )}
                              {isPaid && !isPaidOut && (
                                <button
                                  type="button"
                                  disabled={CARGO_PAYMENT_MAINTENANCE}
                                  onClick={() => handleMarkPayoutDone(b.id)}
                                  className="bg-blue-700 hover:bg-blue-800 text-white font-semibold px-2.5 py-1.5 rounded disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed"
                                >
                                  Жолоочид шилжүүлсэн
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {bookingListingId === item.id && canBookCargo && (
                    <form
                      onSubmit={(e) => handleCreateCargoBooking(e, item)}
                      className="mt-3 p-3.5 bg-purple-50/80 border border-purple-200 rounded-lg space-y-3 opacity-85"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-purple-950">
                          Ачаа өгөх үеийн төлбөр
                        </span>
                        <span className="text-[11px] font-semibold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded">
                          Түр засвартай • Тун удахгүй
                        </span>
                      </div>

                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-xs text-amber-950">
                        Энэ хэсэг түр засвартай байна. Тун удахгүй ачааны төлбөр болон 4 оронтой хүлээн авах код идэвхжинэ.
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-medium mb-1">Илгээгчийн утас *</label>
                          <input
                            type="tel"
                            disabled={CARGO_PAYMENT_MAINTENANCE}
                            placeholder="Жишээ: 9911XXXX"
                            value={customerPhone}
                            onChange={(e) => setCustomerPhone(e.target.value)}
                            className="w-full border rounded-lg px-2.5 py-1.5 text-sm bg-white disabled:bg-gray-100 disabled:text-gray-400"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">Хүлээн авагчийн утас</label>
                          <input
                            type="tel"
                            disabled={CARGO_PAYMENT_MAINTENANCE}
                            placeholder="SMS явуулах дугаар"
                            value={receiverPhone}
                            onChange={(e) => setReceiverPhone(e.target.value)}
                            className="w-full border rounded-lg px-2.5 py-1.5 text-sm bg-white disabled:bg-gray-100 disabled:text-gray-400"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">Ачааны тоо / ширхэг</label>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            disabled={CARGO_PAYMENT_MAINTENANCE}
                            value={bookingQty}
                            onChange={(e) => setBookingQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                            className="w-full border rounded-lg px-2.5 py-1.5 text-sm bg-white disabled:bg-gray-100 disabled:text-gray-400"
                          />
                        </div>
                      </div>

                      {unitAmount > 0 && (
                        <div className="bg-white border border-purple-100 rounded-lg p-2.5 text-xs flex justify-between items-center">
                          <span className="text-gray-600 font-medium">Төлөх нийт дүн:</span>
                          <span className="font-bold text-sm text-gray-900">{formatMnt(previewTotal)}</span>
                        </div>
                      )}

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setBookingListingId(null)}
                          className="text-xs text-gray-600 px-3 py-1.5 rounded-lg border bg-white"
                        >
                          Хаах
                        </button>
                        <button
                          type="submit"
                          disabled={bookingSubmitting || CARGO_PAYMENT_MAINTENANCE}
                          className="text-xs bg-purple-700 hover:bg-purple-800 text-white font-semibold px-3.5 py-1.5 rounded-lg disabled:bg-gray-400 disabled:cursor-not-allowed"
                        >
                          {CARGO_PAYMENT_MAINTENANCE
                            ? 'Түр засвартай • Тун удахгүй'
                            : bookingSubmitting
                            ? 'Бүртгэж байна...'
                            : 'Ачааны төлбөр бүртгэх'}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="mt-4 pt-3 border-t flex flex-wrap justify-between items-center gap-2">
                    <span className="font-bold text-gray-800">Үнэ: {item.price}</span>

                    <div className="flex flex-wrap items-center gap-2">
                      {canBookCargo && (
                        <button
                          type="button"
                          onClick={() => {
                            setBookingListingId(bookingListingId === item.id ? null : item.id);
                            setBookingQty(1);
                          }}
                          className="text-xs bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-semibold px-2.5 py-2 rounded-lg transition"
                        >
                          Ачааны төлбөр (Түр засвартай)
                        </button>
                      )}

                      {deletingId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            placeholder="ПИН код"
                            value={inputPin}
                            onChange={(e) => setInputPin(e.target.value.replace(/\D/g, ''))}
                            className="w-20 border rounded-lg px-2 py-1.5 text-sm text-center bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleDeleteListing(item)}
                            className="bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-2.5 py-2 rounded-lg"
                          >
                            Устгах
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingId(null);
                              setInputPin('');
                            }}
                            className="text-xs text-gray-500 px-1.5 py-1.5"
                          >
                            Болих
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setDeletingId(item.id);
                            setInputPin('');
                          }}
                          className="text-xs text-gray-500 hover:text-red-600 border border-gray-200 hover:border-red-200 px-2.5 py-2 rounded-lg transition bg-white"
                        >
                          Хаах / Устгах
                        </button>
                      )}

                      {isExpired ? (
                        <span className="bg-gray-300 text-gray-600 text-sm font-semibold px-4 py-2 rounded-lg cursor-not-allowed">
                          Хаагдсан
                        </span>
                      ) : (
                        <a
                          href={`tel:${item.phone}`}
                          className="bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
                        >
                          {item.phone} залгах
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
