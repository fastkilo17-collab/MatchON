import { useLayoutEffect, useRef, useState } from 'react';
import { useMatchON } from '../context/MatchONContext';

// จำเฉพาะตัวกรองและตำแหน่งในแท็บนี้ แยกตามบัญชี ไม่เก็บแถวข้อมูลหรือฟอร์มแก้ไข
const views = new Map<string, { values: Record<string, unknown>; top: number; left: number }>();

export function useCatalogView(page: 'tournaments' | 'posters' | 'ranking' | null, ready = true) {
  const { profile } = useMatchON();
  const key = page && `${profile?.id || 'guest'}:${page}`;
  const [view] = useState(() => (key && views.get(key)) || { values: {}, top: 0, left: 0 });
  const stripRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!key) return;
    views.set(key, view);
    if (!ready) return;
    const strip = stripRef.current;
    if (strip) strip.scrollLeft = view.left;
    window.scrollTo({ top: view.top, behavior: 'instant' });
    return () => {
      view.top = window.scrollY;
      view.left = strip?.scrollLeft || 0;
    };
  }, [key, view, ready]);

  return { values: view.values, stripRef };
}

export function useCatalogState<T>(values: Record<string, unknown>, name: string, initial: T) {
  const [value, setValue] = useState<T>(() => (values[name] as T | undefined) ?? initial);
  useLayoutEffect(() => { values[name] = value; }, [values, name, value]);
  return [value, setValue] as const;
}
