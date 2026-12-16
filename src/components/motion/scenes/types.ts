/**
 * Manzara sahneleri için ortak sözleşme.
 *
 * Her şehir Günce'nin gün batımında çizilir: gökyüzünü sahne çizmez (kapsayıcı gün batımı
 * degradesi + aurora verir), sahne yalnızca ufku, siluetleri, güneşi ve hareketli küçük ayrıntıları çizer.
 * - viewBox "0 0 400 260", preserveAspectRatio "xMidYMax slice", overflow visible, taban y=260
 * - Üç derinlik katmanı: uzak (opaklık ~0.3–0.45), orta, yakın (~0.88–0.9); hepsi --sunset-4 ağırlıklı
 * - Renkler yalnızca token: --sunset-1..4, --brand-foreground, --moon, --star, --night-rock
 * - Giriş animasyonu Kapadokya ile aynı: katmanlar aşağıdan (y: 30–50) süzülerek gelir,
 *   ease [0.22, 1, 0.36, 1], gecikmeler delay, delay+0.2, delay+0.35
 */

export type SceneId = "nevsehir" | "antalya" | "new-york" | "istanbul" | "paris" | "tokyo";

export type SceneProps = {
  className?: string;
  /** Mobil: daha az hareketli öğe (ör. balon/kuş/tekne sayısı azalır) */
  compact?: boolean;
  /** Giriş animasyonunun gecikmesi (sn) */
  delay?: number;
  /** false: güneş çizilmez (geniş ekranda aynalı ikinci yarım, güneş tek kalsın) */
  sun?: boolean;
  /**
   * Gece (oturum bitti kilit ekranı): güneş ve hareketli öğeler (balon, kuş, tekne, uçak) yok;
   * pencereler/ışıklar yanık kalır. Siluet rengi kapsayıcıdan gelir (--sunset-4 → --night-rock).
   */
  night?: boolean;
};
