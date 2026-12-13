import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { site, SITE_URL } from "@/content/site";
import { Inter } from "next/font/google";
import type { AbstractIntlMessages } from "next-intl";
import { routing } from "@/i18n/routing";
import { LangProvider } from "@/components/LangProvider";
import { PublicChrome } from "@/components/PublicChrome";
import { getSiteSettings } from "@/server/settings/get-site-settings";
import { getFaq, getInstitutions, getReviews } from "@/server/content/get-content";
import ruMessages from "../../../messages/ru.json";
import uzMessages from "../../../messages/uz.json";

export const revalidate = 60;

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "cyrillic"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

const FIT_BOOTSTRAP = `(function(){try{if(/^\\/(?:(?:ru|uz)\\/)?admin(?:\\/|$)/.test(location.pathname))return;var fine=window.matchMedia("(hover: hover) and (pointer: fine)").matches;var coarse=window.matchMedia("(pointer: coarse)").matches;var shortSide=Math.min(window.screen.width,window.screen.height);if(!fine&&coarse&&shortSide<=640)return;var r=document.documentElement;var w=r.clientWidth||window.innerWidth||1440;var h=window.innerHeight||900;r.classList.add("np-fit");r.style.setProperty("--np-zoom",String(w/1440));r.style.setProperty("--np-svh",(h*1440)/w+"px");}catch(e){}})();`;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

const OG_LOCALE = { ru: "ru_RU", uz: "uz_UZ" } as const;

const BRAND_FULL = {
  ru: "НейроПорт Узбекистан",
  uz: "NeyroPort Oʻzbekiston",
} as const;

const BRAND_SHORT = {
  ru: "НейроПорт",
  uz: "NeyroPort",
} as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "meta" });
  const title = t("title");
  const description = t("description");
  const other = locale === "ru" ? "uz" : "ru";
  const brandFull = BRAND_FULL[locale];
  const brandShort = BRAND_SHORT[locale];

  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s | ${brandFull}` },
    description,
    alternates: {
      canonical: "./",
    },
    openGraph: {
      type: "website",
      siteName: brandFull,
      locale: OG_LOCALE[locale],
      alternateLocale: [OG_LOCALE[other]],
      url: "./",
      title,
      description,
      images: [{ url: "/media/hero-bg.jpg", alt: brandShort }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/media/hero-bg.jpg"],
    },
  };
}

function buildJsonLd(
  locale: string,
  settings: Awaited<ReturnType<typeof getSiteSettings>>,
) {
  const isUz = locale === "uz";
  const phone = settings.phones[0] ?? site.phones[0];
  const telephone = phone.replace(/[^\d+]/g, "");
  const address = isUz ? settings.address.uz : settings.address.ru;
  const social = [
    settings.social.telegram,
    settings.social.instagram,
    settings.social.youtube,
  ].filter(Boolean);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Organization", "LocalBusiness"],
        "@id": `${SITE_URL}/#organization`,
        name: isUz ? BRAND_FULL.uz : BRAND_FULL.ru,
        alternateName: isUz ? BRAND_FULL.ru : BRAND_FULL.uz,
        url: SITE_URL,
        logo: `${SITE_URL}/media/logo.svg`,
        telephone,
        email: settings.email,
        address: {
          "@type": "PostalAddress",
          streetAddress: address,
          addressLocality: isUz ? "Toshkent" : "Ташкент",
          addressCountry: "UZ",
        },
        areaServed: { "@type": "Country", name: "Uzbekistan" },
        ...(social.length ? { sameAs: social } : {}),
      },
      {
        "@type": ["Product", "MedicalDevice"],
        "@id": `${SITE_URL}/#product`,
        name: isUz ? BRAND_SHORT.uz : BRAND_SHORT.ru,
        description: isUz
          ? "Translingual neyrostimulyatsiya apparati NeyroPort."
          : "Аппарат транслингвальной нейростимуляции НейроПорт.",
        url: SITE_URL,
        brand: { "@type": "Brand", name: isUz ? BRAND_SHORT.uz : BRAND_SHORT.ru },
        offers: {
          "@type": "Offer",
          price: settings.priceFrom,
          priceCurrency: "UZS",
          availability: "https://schema.org/InStock",
          url: SITE_URL,
          seller: { "@id": `${SITE_URL}/#organization` },
        },
      },
    ],
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: urlLocale } = await params;
  if (!hasLocale(routing.locales, urlLocale)) notFound();
  setRequestLocale(urlLocale);

  const [settings, reviews, institutions, faq] = await Promise.all([
    getSiteSettings(),
    getReviews(),
    getInstitutions(),
    getFaq(),
  ]);

  const jsonLd = JSON.stringify(buildJsonLd(urlLocale, settings)).replace(
    /</g,
    "\\u003c",
  );

  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang={urlLocale} className={`${inter.variable} h-full`} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: FIT_BOOTSTRAP }} />
      </head>
      <body className="min-h-full flex flex-col antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
        <LangProvider
          initial={urlLocale}
          routingLocale={urlLocale}
          catalogs={{
            ru: ruMessages as unknown as AbstractIntlMessages,
            uz: uzMessages as unknown as AbstractIntlMessages,
          }}
        >
          <PublicChrome settings={settings} cms={{ reviews, institutions, faq }}>
            {children}
          </PublicChrome>
        </LangProvider>
      </body>
    </html>
  );
}
