import { CopyButton } from './copy-button';
import { Gift, Landmark } from 'lucide-react';
import type { WeddingInvitationViewModel as Wedding } from '@/lib/invitation/model';
import { photo } from './chrome';
import { MotionReveal } from './motion';
import { Wishlist } from './wishlist';

const en = {
  cash: 'Bank transfer',
  scan: 'Scan to send a gift',
  shipping: 'Gift delivery',
  registry: 'Our wishlist',
  all: 'All',
  visit: 'View at store',
};
const id: typeof en = {
  cash: 'Transfer bank',
  scan: 'Pindai untuk mengirim hadiah',
  shipping: 'Alamat pengiriman hadiah',
  registry: 'Daftar hadiah kami',
  all: 'Semua',
  visit: 'Lihat di toko',
};
type Props = { wedding: Wedding };
export function Gifts({ wedding }: Props) {
  const { locale, gifts_config } = wedding;
  const text = { en, id }[locale];
  const {
    accounts,
    shipping_address: address,
    wishlist_items,
    qris_media_id,
  } = gifts_config;
  const qr = photo(wedding, qris_media_id);
  return (
    <section id="tw-gifts" className="tw-section tw-gifts">
      <div id="tw-cash-fund" className="tw-container tw-gifts-chapters">
        {accounts.length > 0 && (
          <MotionReveal>
            <section className="tw-gift-chapter">
              <h2 className="tw-section-title">{text.cash}</h2>
              <div className="tw-bank-cards-grid">
                {accounts.map((account) => (
                  <article key={account.id} className="tw-bank-card">
                    <div className="tw-bank-card-top">
                      <Landmark aria-hidden size={18} />
                      <strong className="tw-bank-label">
                        {account.provider}
                      </strong>
                    </div>
                    <p className="tw-bank-account">{account.account_number}</p>
                    <div className="tw-bank-card-bottom">
                      <span className="tw-bank-holder">
                        {account.account_holder}
                      </span>
                      <CopyButton
                        kind="number"
                        value={account.account_number}
                        locale={locale}
                        context={account.provider}
                      />
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </MotionReveal>
        )}
        {qr && (
          <MotionReveal delayIndex={1}>
            <section className="tw-qris-feature-card">
              <div className="tw-qris-visual">
                <picture>
                  <img
                    decoding="async"
                    loading="lazy"
                    className="tw-qris-code"
                    src={qr}
                    alt="QRIS"
                  />
                </picture>
              </div>
              <div className="tw-qris-details">
                <span className="tw-qris-kicker">QRIS</span>
                <h2 className="tw-qris-heading">{text.scan}</h2>
              </div>
            </section>
          </MotionReveal>
        )}
        {address && (
          <MotionReveal delayIndex={2}>
            <section className="tw-delivery-strip">
              <span className="tw-delivery-icon-wrap">
                <Gift aria-hidden size={20} />
              </span>
              <div className="tw-delivery-content">
                <h2 className="tw-delivery-eyebrow">{text.shipping}</h2>
                <strong className="tw-delivery-recipient">
                  {address.recipient_name} · {address.phone}
                </strong>
                <p className="tw-delivery-address">{address.address}</p>
              </div>
            </section>
          </MotionReveal>
        )}
        {wishlist_items.length > 0 && (
          <MotionReveal delayIndex={3}>
            <section className="tw-wishlist-section">
              <h2 className="tw-section-title">{text.registry}</h2>
              <Wishlist
                all={text.all}
                items={wishlist_items.map((item) => ({
                  id: item.id,
                  category: item.category,
                  card: <Product key={item.id} item={item} wedding={wedding} />,
                }))}
              />
            </section>
          </MotionReveal>
        )}
      </div>
    </section>
  );
}
function Product({
  wedding,
  item,
}: Props & { item: Wedding['gifts_config']['wishlist_items'][number] }) {
  const src = photo(wedding, item.photo_media_id);
  return (
    <article className="tw-wishlist-card">
      {src && (
        <picture className="tw-wishlist-media">
          <img
            decoding="async"
            className="tw-wishlist-img"
            loading="lazy"
            src={src}
            alt=""
          />
        </picture>
      )}
      <div className="tw-wishlist-body">
        <div className="tw-wishlist-meta-row">
          <span className="tw-wishlist-store">
            {new URL(item.url).hostname}
          </span>
          {item.price_hint && (
            <span className="tw-wishlist-price">{item.price_hint}</span>
          )}
        </div>
        <h3 className="tw-wishlist-card-title">{item.item_name}</h3>
        {item.note && <p className="tw-wishlist-card-note">{item.note}</p>}
        <a
          className="tw-wishlist-link"
          href={item.url}
          target="_blank"
          rel="noreferrer"
          aria-label={`${{ en, id }[wedding.locale].visit} — ${item.item_name}`}>
          {{ en, id }[wedding.locale].visit}
        </a>
      </div>
    </article>
  );
}
