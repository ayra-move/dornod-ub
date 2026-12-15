export interface RouteConfig {
  slug: string;
  from: string;
  to: string;
  title: string;
  description: string;
}

export const POPULAR_ROUTES: RouteConfig[] = [
  {
    slug: 'ub-darkhan',
    from: 'Улаанбаатар',
    to: 'Дархан',
    title: 'Улаанбаатар → Дархан унаа, ачаа',
    description:
      'Улаанбаатараас Дархан чиглэлд явах жолооч, зорчигч болон ачаа илгээх зарууд. Бүртгэлгүй, шууд холбогдоорой.',
  },
  {
    slug: 'darkhan-ub',
    from: 'Дархан',
    to: 'Улаанбаатар',
    title: 'Дархан → Улаанбаатар унаа, ачаа',
    description:
      'Дарханаас Улаанбаатар чиглэлд хөдлөх унаа болон ачаа тээврийн зарууд.',
  },
  {
    slug: 'ub-erdenet',
    from: 'Улаанбаатар',
    to: 'Эрдэнэт',
    title: 'Улаанбаатар → Эрдэнэт унаа, ачаа',
    description:
      'Улаанбаатараас Эрдэнэт чиглэлийн суудлын унаа болон ачаа хүргэлтийн зарууд.',
  },
  {
    slug: 'erdenet-ub',
    from: 'Эрдэнэт',
    to: 'Улаанбаатар',
    title: 'Эрдэнэт → Улаанбаатар унаа, ачаа',
    description:
      'Эрдэнэтээс Улаанбаатар чиглэлийн унаа болон ачаа тээврийн зарууд.',
  },
  {
    slug: 'ub-choibalsan',
    from: 'Улаанбаатар',
    to: 'Чойбалсан',
    title: 'Улаанбаатар → Чойбалсан унаа, ачаа',
    description:
      'Улаанбаатараас Дорнод, Чойбалсан чиглэлд зорчих унаа болон ачаа илгээх зарууд.',
  },
  {
    slug: 'choibalsan-ub',
    from: 'Чойбалсан',
    to: 'Улаанбаатар',
    title: 'Чойбалсан → Улаанбаатар унаа, ачаа',
    description:
      'Чойбалсан, Дорнодоос Улаанбаатар чиглэлд хөдлөх жолооч, зорчигч, ачааны зарууд.',
  },
];

export function findRouteBySlug(slug: string): RouteConfig | undefined {
  return POPULAR_ROUTES.find((r) => r.slug === slug);
}
