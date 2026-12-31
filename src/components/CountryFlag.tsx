import React, { useState } from "react";

interface CountryFlagProps {
  countryCode?: string;
  countryName?: string;
}

const ISO_ALPHA2_REGEX = /^[A-Za-z]{2}$/;

export const CountryFlag: React.FC<CountryFlagProps> = ({
  countryCode,
  countryName,
}) => {
  const [failedCode, setFailedCode] = useState<string | null>(null);

  if (!countryCode || !ISO_ALPHA2_REGEX.test(countryCode)) {
    return (
      <span className="font-mono text-muted" title={countryName ?? "Unknown"}>
        N/A
      </span>
    );
  }

  const upper = countryCode.toUpperCase();
  const lower = countryCode.toLowerCase();
  const showImage = failedCode !== upper;

  return (
    <span
      className="inline-flex items-center gap-1.5"
      title={countryName ? `${countryName} (${upper})` : upper}
    >
      {showImage && (
        <img
          src={`https://flagcdn.com/w40/${lower}.png`}
          srcSet={`https://flagcdn.com/w80/${lower}.png 2x`}
          width={18}
          height={13}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          onError={() => setFailedCode(upper)}
          className="h-[13px] w-[18px] shrink-0 rounded-[2px] border border-hairline object-cover"
        />
      )}
      <span className="font-mono font-medium text-ink">{upper}</span>
    </span>
  );
};
