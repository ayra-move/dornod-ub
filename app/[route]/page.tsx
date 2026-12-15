import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import { POPULAR_ROUTES, findRouteBySlug, type RouteConfig } from '@/lib/routes';

interface ListingItem {
  id: number;
  direction: string;
  post_type: string;
  travel_date: string;
  seats_or_cargo: string;
  location?: string | null;
  price?: string | null;
  phone: string;
  note?: string | null;
  created_at?: string;
}

type PageProps = {
  params: Promise<{ route: string }>;
};

function getDateStatus(travelDateStr: string): {
  isExpired: boolean;
  isHidden: boolean;
} {
  if (!travelDateStr) {
    return { isExpired: false, isHidden: false };
  }

  const parsed = new Date(`${travelDateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { isExpired: false, isHidden: false };
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const travelStart = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();

  const diffDays = Math.floor((todayStart - travelStart) / (1000 * 60 * 60 * 24));

  return {
    isExpired: diffDays > 0,
    isHidden: diffDays >= 3,
  };
}

export async function generateStaticParams() {
  return POPULAR_ROUTES.map((r) => ({ route: r.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { route } = await params;
  const routeConfig = findRouteBySlug(route);

  if (!routeConfig) {
    return { title: 'Чиглэл олдсонгүй' };
  }

  return {
    title: `${routeConfig.title} | Altan Terem`,
    description: routeConfig.description,
    openGraph: {
      title: routeConfig.title,
      description: routeConfig.description,
    },
  };
}

async function RouteListings({ routeConfig }: { routeConfig: RouteConfig }) {
  const { data } = await supabase
    .from('listings')
    .select('id, direction, post_type, travel_date, seats_or_cargo, location, price, phone, note, created_at')
    .ilike('direction', `%${routeConfig.from}%`)
    .ilike('direction', `%${routeConfig.to}%`)
    .order('created_at', { ascending: false })
    .limit(50);

  const listings: ListingItem[] = (data || []).filter((item) => {
    const dir = (item.direction || '').toLowerCase();
    const fromIdx = dir.indexOf(routeConfig.from.toLowerCase());
    const toIdx = dir.indexOf(routeConfig.to.toLowerCase());
    const matchesRoute = fromIdx !== -1 && toIdx !== -1 && fromIdx < toIdx;
    if (!matchesRoute) return false;

    const { isHidden } = getDateStatus(item.travel_date);
    return !isHidden;
  });

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-base text-gray-800">
          Идэвхтэй зарууд ({listings.length})
        </h2>
      </div>

      {listings.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center space-y-3">
          <p className="text-gray-600 text-sm">
            Одоогоор {routeConfig.from} → {routeConfig.to} чиглэлд зар ороогүй байна.
          </p>
          <Link
            href="/"
            className="inline-block bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-blue-800 transition"
          >
            Эхний зарыг оруулах
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {listings.map((item) => {
            const { isExpired } = getDateStatus(item.travel_date);

            return (
              <article
                key={item.id}
                className={`border rounded-xl p-4 shadow-sm space-y-2 ${
                  isExpired
                    ? 'bg-gray-50/90 border-gray-200 opacity-85'
                    : 'bg-white border-gray-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70">
                      {item.post_type}
                    </span>
                    <span className="text-xs text-gray-500">
                      Хөдлөх: <strong>{item.travel_date}</strong>
                    </span>
                    {isExpired && (
                      <span className="text-xs font-medium px-2.5 py-0.5 rounded-md bg-gray-200 text-gray-600">
                        Хугацаа дууссан
                      </span>
                    )}
                  </div>
                </div>

                <div className="font-bold text-base text-gray-900">
                  {item.direction}
                </div>

                <div className="text-sm text-gray-700 space-y-1">
                  {item.seats_or_cargo && <div>Багтаамж: {item.seats_or_cargo}</div>}
                  {item.location && <div>Байршил: {item.location}</div>}
                  {item.price && (
                    <div>
                      Үнэ: <strong>{item.price}</strong>
                    </div>
                  )}
                  {item.note && (
                    <p className="text-xs text-gray-500 pt-1">{item.note}</p>
                  )}
                </div>

                <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                  <a
                    href={`tel:${item.phone}`}
                    className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-3.5 py-2 rounded-lg transition"
                  >
                    Залгах: {item.phone}
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

async function RouteContent({ params }: PageProps) {
  const { route } = await params;
  const routeConfig = findRouteBySlug(route);

  if (!routeConfig) {
    notFound();
  }

  return (
    <>
      <header className="bg-blue-700 text-white py-5 px-4 shadow-sm">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/" className="text-xs text-blue-100 hover:underline">
              ← Бүх чиглэл рүү буцах
            </Link>
            <h1 className="text-xl sm:text-2xl font-bold mt-1">
              {routeConfig.title}
            </h1>
          </div>
          <Link
            href="/"
            className="bg-white text-blue-700 font-semibold px-4 py-2 rounded-lg text-sm hover:bg-blue-50 transition"
          >
            + Зар нэмэх
          </Link>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 mt-6 space-y-6">
        <section className="bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-700 leading-relaxed">
          <p>{routeConfig.description}</p>
        </section>

        <Suspense
          fallback={
            <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-sm text-gray-500">
              Заруудыг ачааллаж байна...
            </div>
          }
        >
          <RouteListings routeConfig={routeConfig} />
        </Suspense>

        <section className="pt-4 border-t border-gray-200">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
            Бусад түгээмэл чиглэлүүд
          </h3>
          <div className="flex flex-wrap gap-2">
            {POPULAR_ROUTES.filter((r) => r.slug !== routeConfig.slug).map((r) => (
              <Link
                key={r.slug}
                href={`/${r.slug}`}
                className="text-xs bg-white border border-gray-200 hover:border-blue-400 text-gray-700 px-3 py-1.5 rounded-full transition"
              >
                {r.from} → {r.to}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

export default function RoutePage({ params }: PageProps) {
  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 pb-12">
      <Suspense
        fallback={
          <div className="max-w-3xl mx-auto px-4 py-12 text-center text-sm text-gray-500">
            Чиглэлийн мэдээлэл ачааллаж байна...
          </div>
        }
      >
        <RouteContent params={params} />
      </Suspense>
    </main>
  );
}
