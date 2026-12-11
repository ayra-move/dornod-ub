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

export default function Home() {
  const [listings, setListings] = useState<Listing[]>([]);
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
      } else {
        alert('Устгахад алдаа гарлаа: ' + error.message);
      }
    } else {
      alert('ПИН код буруу байна!');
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
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowFeedback(!showFeedback);
                setFeedbackSent(false);
              }}
              className="bg-white/15 hover:bg-white/25 text-white font-semibold px-3.5 py-2 rounded-lg text-xs sm:text-sm transition"
            >
              {showFeedback ? 'Хаах' : 'Санал хүсэлт'}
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

                  <div className="mt-4 pt-3 border-t flex flex-wrap justify-between items-center gap-2">
                    <span className="font-bold text-gray-800">Үнэ: {item.price}</span>

                    <div className="flex flex-wrap items-center gap-2">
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
