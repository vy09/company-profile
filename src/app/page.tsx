import { DEFAULT_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/seo";
import { services, WHATSAPP_NUMBER } from "./data/data";
import HomePage from "./component/layout/HomePage";

export default function Page() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "HVACBusiness",
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/dwi-teknik-logo.png`,
    image: `${SITE_URL}/hero/img456.jpg`,
    description: DEFAULT_DESCRIPTION,
    telephone: WHATSAPP_NUMBER,
    email: "halo@dwiteknik.id",
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
          "Sunday",
        ],
        opens: "07:00",
        closes: "21:00",
      },
    ],
    priceRange: "Rp90.000 - Rp5.000.000+",
    areaServed: [
      { "@type": "City", name: "Jakarta" },
      { "@type": "City", name: "Bogor" },
      { "@type": "City", name: "Depok" },
      { "@type": "City", name: "Tangerang" },
      { "@type": "City", name: "Bekasi" },
    ],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Layanan & Produk AC Dwi Teknik",
      itemListElement: [
        ...services.map((service) => ({
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: service.name,
            description: service.description,
          },
          price: service.price,
          priceCurrency: "IDR",
        })),
        {
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: "Jual AC Baru & Second Bergaransi",
            description:
              "Penjualan unit AC split baru dan second siap pakai dengan opsi pemasangan.",
          },
        },
        {
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: "Sewa AC Standing & Pendingin Acara",
            description:
              "Penyewaan unit pendingin untuk acara dalam dan luar ruang di Jabodetabek.",
          },
        },
      ],
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <HomePage />
    </>
  );
}
