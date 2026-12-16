'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Listing } from '@/lib/listingFilter';

interface ListingCardProps {
  item: Listing & { is_phone_verified?: boolean | null };
  isExpired?: boolean;
  onReported?: (listingId: number) => void;
  onDelete?: (item: Listing, pin: string) => Promise<void> | void;
}

export default function ListingCard({
  item,
  isExpired = false,
  onReported,
  onDelete,
}: ListingCardProps) {
  const [openReport, setOpenReport] = useState(false);
  const [reason, setReason] = useState('Хуурамч / Буруу мэдээлэл');
  const [submitting, setSubmitting] = useState(false);
  const [reported, setReported] = useState<boolean>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('reported_listings_v1') || '[]');
      return Array.isArray(saved) && saved.includes(item.id);
    } catch {
      return false;
    }
  });

  const [deleting, setDeleting] = useState(false);
  const [pin, setPin] = useState('');

  const handleReportSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);

    const { error } = await supabase.rpc('report_listing', {
      listing_id: item.id,
      reason,
    });

    setSubmitting(false);

    if (error) {
      alert('Мэдэгдэхэд алдаа гарлаа.');
      return;
    }

    try {
      const saved = JSON.parse(localStorage.getItem('reported_listings_v1') || '[]');
      const next = Array.from(new Set([...(Array.isArray(saved) ? saved : []), item.id]));
      localStorage.setItem('reported_listings_v1', JSON.stringify(next));
    } catch {
      // ignore storage error
    }

    setReported(true);
    setOpenReport(false);
    onReported?.(item.id);
  };

  const isDriver = item.post_type === 'Жолооч';
  const isPassenger = item.post_type === 'Зорчигч';

  const badgeStyle = isDriver
    ? 'bg-blue-50 text-blue-800 border border-blue-200'
    : isPassenger
      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
      : 'bg-amber-50 text-amber-800 border border-amber-200';

  return (
    <div
      className={`bg-white rounded-xl p-4 sm:p-5 shadow-sm border ${
        isExpired ? 'border-gray-200 opacity-75' : 'border-gray-200'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
            {item.post_type && (
              <span className={`px-2.5 py-0.5 rounded-full font-medium ${badgeStyle}`}>
                {item.post_type}
              </span>
            )}
            {item.is_phone_verified && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M16.403 12.652a3 3 0 000-5.304 3 3 0 00-3.75-3.751 3 3 0 00-5.305 0 3 3 0 00-3.751 3.75 3 3 0 000 5.305 3 3 0 003.75 3.751 3 3 0 005.305 0 3 3 0 003.751-3.75zm-2.546-4.46a.75.75 0 00-1.214-.883l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>Утас баталгаажсан</span>
              </span>
            )}
            {item.travel_date && <span>Хөдлөх: {item.travel_date}</span>}
            {isExpired && (
              <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                Хугацаа дууссан
              </span>
            )}
          </div>
          {item.direction && (
            <h3 className="mt-1.5 text-base font-bold text-gray-900">{item.direction}</h3>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {item.price != null && item.price !== '' && (
            <span className="text-sm font-bold text-gray-900">
              {Number(String(item.price).replace(/[^\d.-]/g, '')).toLocaleString()}₮
            </span>
          )}
          {item.phone && (
            <a
              href={`tel:${item.phone}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-3.5 h-3.5 shrink-0"
                aria-hidden="true"
              >
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              <span>{item.phone}</span>
            </a>
          )}
        </div>
      </div>

      <div className="mt-2.5 space-y-1 text-xs sm:text-sm text-gray-700">
        {item.seats_or_cargo && (
          <div>
            <span className="font-semibold text-gray-900">Суудал / Ачаа:</span> {item.seats_or_cargo}
          </div>
        )}
        {item.location && (
          <div>
            <span className="font-semibold text-gray-900">Байршил:</span> {item.location}
          </div>
        )}
        {item.note && (
          <div>
            <span className="font-semibold text-gray-900">Тайлбар:</span> {item.note}
          </div>
        )}
      </div>

      <div className="mt-3 pt-2.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
        {reported ? (
          <span className="text-xs text-amber-700 font-medium">
            Мэдэгдэл хүлээн авлаа. Баярлалаа!
          </span>
        ) : openReport ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="border rounded px-2 py-1 text-xs bg-white"
            >
              <option value="Хуурамч / Буруу мэдээлэл">Хуурамч / Буруу мэдээлэл</option>
              <option value="Утас холбогдохгүй / Буруу дугаар">Утас холбогдохгүй / Буруу дугаар</option>
              <option value="Зар дууссан / Ачаа гарсан">Зар дууссан / Ачаа гарсан</option>
            </select>
            <button
              type="button"
              onClick={handleReportSubmit}
              disabled={submitting}
              className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-2.5 py-1 rounded transition disabled:opacity-50"
            >
              {submitting ? 'Илгээж байна...' : 'Илгээх'}
            </button>
            <button
              type="button"
              onClick={() => setOpenReport(false)}
              className="text-xs text-gray-500 px-1.5 py-1"
            >
              Болих
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setOpenReport(true);
              setReason('Хуурамч / Буруу мэдээлэл');
            }}
            className="text-xs text-gray-400 hover:text-amber-700 transition"
          >
            Мэдэгдэх
          </button>
        )}

        {onDelete && (
          deleting ? (
            <div className="flex items-center gap-1.5">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="ПИН код"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="border rounded px-2 py-1 text-xs w-24"
              />
              <button
                type="button"
                onClick={async () => {
                  await onDelete(item, pin);
                  setDeleting(false);
                  setPin('');
                }}
                className="bg-red-600 text-white text-xs font-semibold px-2.5 py-1 rounded"
              >
                Устгах
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleting(false);
                  setPin('');
                }}
                className="text-xs text-gray-500 px-1.5 py-1"
              >
                Болих
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDeleting(true);
                setPin('');
              }}
              className="text-xs text-gray-400 hover:text-red-600 transition"
            >
              Зар устгах
            </button>
          )
        )}
      </div>
    </div>
  );
}
