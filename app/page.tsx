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
}

const UB_AREAS = [
  'БЗД / Офицер / Амгалан',
  'Төв / 13-р хороолол / СБД',
  'ХУД / Яармаг / Нисэх',
  'ХУД / Зайсан / 120 мянгат',
  'СХД / 1-р хороолол / Драгон',
  'БГД / 3, 4-р хороолол',
  'Хаяг руу хүргэж өгнө / Тохиролцоно',
];

export default function Home() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDirection, setFilterDirection] = useState('Бүгд');
  const [filterType, setFilterType] = useState('Бүгд');
  const [showForm, setShowForm] = useState(false);

  const [direction, setDirection] = useState('Дорнод -> УБ');
  const [postType, setPostType] = useState('Жолооч');
  const [travelDate, setTravelDate] = useState('');
  const [seatCount, setSeatCount] = useState('3 суудалтай');
  const [cargoOption, setCargoOption] = useState('Ачаа авна (жижиг/дунд)');
  const [location, setLocation] = useState(UB_AREAS[0]);
  const [price, setPrice] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchListings = async () => {
    setLoading(true);
    const today = new Date().toISOString().split('T')[0];
    const { data, error } = await supabase
      .from('listings')
      .select('*')
      .gte('travel_date', today)
      .order('travel_date', { ascending: true });

    if (!error && data) {
      setListings(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchListings();
  }, []);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const combinedDetails =
      postType === 'Ачаа илгээх'
        ? cargoOption
        : `${seatCount} | ${cargoOption}`;

    const { error } = await supabase.from('listings').insert([
      {
        direction,
        post_type: postType,
        travel_date: travelDate,
        seats_or_cargo: combinedDetails,
        location,
        price: price.trim(),
        phone,
        note,
      },
    ]);

    setSubmitting(false);
    if (!error) {
      setShowForm(false);
      setPrice('');
      setPhone('');
      setNote('');
      fetchListings();
    } else {
      alert('Алдаа гарлаа: ' + error.message);
    }
  };

  const filteredListings = listings.filter((item) => {
    const matchDir = filterDirection === 'Бүгд' || item.direction === filterDirection;
    const matchType =
      filterType === 'Бүгд' ||
      item.post_type === filterType ||
      (filterType === 'Жолооч' && item.post_type.startsWith('Жолооч')) ||
      (filterType === 'Зорчигч' && item.post_type.startsWith('Зорчигч'));
    return matchDir && matchType;
  });

  const getBadgeStyle = (type: string) => {
    if (type.startsWith('Жолооч')) return 'bg-emerald-100 text-emerald-800';
    if (type === 'Ачаа илгээх') return 'bg-purple-100 text-purple-800';
    return 'bg-orange-100 text-orange-800';
  };

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 pb-12">
      <header className="bg-blue-700 text-white py-5 px-4 shadow-md">
        <div className="max-w-3xl mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">Дорнод - УБ Унаа & Ачаа</h1>
            <p className="text-xs text-blue-100 mt-0.5">Холын замын жолооч, зорчигч, ачаа холбох самбар</p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-amber-400 hover:bg-amber-500 text-gray-900 font-semibold px-4 py-2 rounded-lg text-sm transition"
          >
            {showForm ? 'Хаах' : '+ Зар нэмэх'}
          </button>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 mt-6">
        {showForm && (
          <form onSubmit={handleSubmit} className="bg-white p-5 rounded-xl shadow-md mb-6 border border-blue-100 space-y-4">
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
                <label className="block text-sm font-medium mb-1">Чиглэл</label>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value)}
                  className="w-full border rounded-lg p-2.5 bg-white"
                >
                  <option value="Дорнод -> УБ">Дорнод -&gt; УБ</option>
                  <option value="УБ -> Дорнод">УБ -&gt; Дорнод</option>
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
                <label className="block text-sm font-medium mb-1">
                  {direction === 'Дорнод -> УБ' ? 'УБ-т очих байршил' : 'УБ-аас хөдлөх байршил'}
                </label>
                <select
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full border rounded-lg p-2.5 bg-white"
                >
                  {UB_AREAS.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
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

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium mb-1">
                  {postType === 'Жолооч' ? 'Үнэ (Заавал оруулна) *' : 'Санал болгох үнэ (Заавал оруулна) *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    postType === 'Жолооч'
                      ? 'Жишээ: 1 суудал 80,000₮, жижиг ачаа 20,000₮'
                      : postType === 'Зорчигч'
                      ? 'Жишээ: 80,000₮'
                      : 'Жишээ: 20,000₮'
                  }
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full border rounded-lg p-2.5"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Жишиг ханш: 1 суудал 70,000–90,000₮ • Жижиг ачаа 15,000–30,000₮
                </p>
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

        <div className="flex flex-wrap gap-2 mb-5">
          {['Бүгд', 'Дорнод -> УБ', 'УБ -> Дорнод'].map((dir) => (
            <button
              key={dir}
              onClick={() => setFilterDirection(dir)}
              className={`px-3.5 py-1.5 rounded-full text-sm font-medium border transition ${
                filterDirection === dir
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-white text-gray-700 border-gray-300'
              }`}
            >
              {dir}
            </button>
          ))}
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="ml-auto px-3 py-1.5 rounded-full text-sm border border-gray-300 bg-white"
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
            {filteredListings.map((item) => (
              <div key={item.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
                <div className="flex justify-between items-start gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-md ${getBadgeStyle(item.post_type)}`}>
                      {item.post_type}
                    </span>
                    <span className="font-bold text-blue-700 text-sm">{item.direction}</span>
                  </div>
                  <span className="text-xs font-semibold bg-gray-100 px-2.5 py-1 rounded-md text-gray-700">
                    Огноо: {item.travel_date}
                  </span>
                </div>

                <p className="mt-3 font-semibold text-base">{item.seats_or_cargo}</p>

                {item.location && (
                  <p className="text-sm text-blue-800 bg-blue-50 inline-block px-2.5 py-0.5 rounded mt-1.5 font-medium">
                    УБ байршил: {item.location}
                  </p>
                )}

                {item.note && <p className="text-sm text-gray-600 mt-1.5">{item.note}</p>}

                <div className="mt-4 pt-3 border-t flex justify-between items-center">
                  <span className="font-bold text-gray-800">Үнэ: {item.price}</span>
                  <a
                    href={`tel:${item.phone}`}
                    className="bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
                  >
                    {item.phone} залгах
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}