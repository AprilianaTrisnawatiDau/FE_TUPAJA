function formatRupiah(value) {
  return `Rp${Number(value || 0).toLocaleString("id-ID")}`;
}

export default function PopularMenu({ styles, items, onAdd }) {
  return (
    <>
      <div className={styles.sectionTitle}>
        <i className="fa-solid fa-star" />
        Menu Populer
      </div>

      <div className={`${styles.horizontalMenu} ${styles.popularDivider}`}>
        {items.map((product, index) => (
          <article
            className={`${styles.popularCard} ${styles.cardEntrance} ${product.soldOut ? styles.soldOutCard : ""}`}
            style={{ "--card-index": index }}
            key={product.name}
          >
            <div className={`${styles.popularImage} ${product.soldOut ? styles.soldOutImage : ""}`}>
              <img src={product.image} alt={product.name} />
            </div>

            <h4>{product.name}</h4>

            {product.soldOut ? (
              <div className={styles.price} style={{ color: "var(--primary-red)", fontWeight: 700 }}>
                Stok Habis
              </div>
            ) : (
              <div className={styles.price}>{formatRupiah(product.price)}</div>
            )}

            <button
              disabled={product.soldOut}
              style={product.soldOut ? { opacity: 0.4, cursor: "not-allowed" } : undefined}
              className={styles.addButton}
              type="button"
              aria-label={`Tambah ${product.name}`}
              onClick={() => !product.soldOut && onAdd(product)}
            >
              <i className="fa-solid fa-plus" />
            </button>
          </article>
        ))}
      </div>
    </>
  );
}