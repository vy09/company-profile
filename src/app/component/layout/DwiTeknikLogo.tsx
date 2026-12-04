import Image from "next/image";

export function DwiTeknikLogo({ className }: { className: string }) {
  return (
    <Image
      src="/dwi-teknik-logo.png"
      alt=""
      width={265}
      height={292}
      className={className}
    />
  );
}
