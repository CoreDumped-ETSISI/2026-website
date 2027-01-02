import { IconArrowRight, IconPhoto } from "@tabler/icons-react";

import { SkeletonImage } from "../../../common/Loading/Loading";
import { useLang } from "../../../i18n/lang";
import {
  formatPriceEur,
  getLocalizedField,
  getPublicMediaUrl,
} from "../../../utils/contentHelpers";

export default function Producto({ product, onSelect }) {
  const { lang, t } = useLang();

  const name = getLocalizedField(product, "name", lang);
  const description = getLocalizedField(product, "description", lang);
  const variants = product.variants || [];
  const totalStock = variants.reduce((acc, v) => acc + Number(v.stock || 0), 0);
  const isSoldOut = totalStock <= 0;

  const imageUrl = getPublicMediaUrl("store-media", product.image_path, {
    width: 800,
    quality: 82,
  });

  const handleKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect?.(product);
    }
  };

  return (
    <article
      className={`tienda-card${isSoldOut ? " tienda-card--soldout" : ""}`}
      role="button"
      tabIndex={0}
      onClick={() => onSelect?.(product)}
      onKeyDown={handleKeyDown}
      aria-label={name}
    >
      <div className="tienda-card-media">
        {imageUrl ? (
          <SkeletonImage
            src={imageUrl}
            alt={product.image_alt || name}
            width="100%"
            height="100%"
            fit="cover"
            loading="lazy"
          />
        ) : (
          <div className="tienda-card-placeholder" aria-hidden="true">
            <IconPhoto size={28} stroke={1.4} />
            <span>{t("Sin imagen")}</span>
          </div>
        )}

        {isSoldOut && (
          <span className="tienda-card-soldout-pill">{t("Agotado")}</span>
        )}

        <span className="tienda-card-price-pill">
          {formatPriceEur(product.price_cents, lang)}
        </span>
      </div>

      <div className="tienda-card-body">
        <h3 className="tienda-card-title">{name}</h3>

        {description && <p className="tienda-card-desc">{description}</p>}

        {variants.length > 0 && (
          <div className="tienda-variants-preview" aria-label={t("Tallas disponibles")}>
            {variants.map((variant) => (
              <span
                key={variant.id}
                className={`tienda-variant-chip${variant.stock <= 0 ? " is-empty" : ""}`}
              >
                {variant.label}
              </span>
            ))}
          </div>
        )}

        <div className="tienda-card-footer">
          <span className="tienda-stock-label">
            {isSoldOut
              ? t("Sin stock")
              : `${totalStock} ${t("disponibles")}`}
          </span>
          <span className="tienda-card-cta">
            <span>{isSoldOut ? t("Ver ficha") : t("Ver y reservar")}</span>
            <IconArrowRight size={14} stroke={1.8} aria-hidden="true" />
          </span>
        </div>
      </div>
    </article>
  );
}
