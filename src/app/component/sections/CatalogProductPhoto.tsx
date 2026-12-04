"use client";

import Image from "next/image";
import { useState } from "react";
import type { Product, ProductImage } from "../../data/data";
import { ProductIllustration } from "./Shared";

export default function CatalogProductPhoto({
  photo,
  name,
  tone,
}: {
  photo: ProductImage;
  name: string;
  tone: Product["tone"];
}) {
  const [failed, setFailed] = useState(false);

  if (failed) return <ProductIllustration tone={tone} />;

  return (
    <Image
      src={photo.publicUrl}
      alt={photo.altText || name}
      fill
      unoptimized
      sizes="(max-width: 700px) 90vw, (max-width: 1100px) 45vw, 30vw"
      style={{ objectFit: "contain" }}
      onError={() => setFailed(true)}
    />
  );
}
