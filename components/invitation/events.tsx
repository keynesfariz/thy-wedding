import type { ReactNode } from 'react';
import type { WeddingInvitationViewModel as Wedding } from '@/lib/invitation/model';
import { dress, sections, type Dress } from '@/lib/events/schema';
import { Venue } from './venue';
import { eventLabels, type EventProps } from './occasion';
import { Tabs, TabsTab, TabsPanel, TabsList } from '@ui-sdk/react/tabs';
import { LucideIcon } from '@/components/lucide-icon';
import { copy } from './copy';
import { MotionReveal } from './motion';
import { schedule } from './occasion';
function Block({
  title,
  className,
  children,
}: {
  title: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <div className="tw-block-header">
        <h3 className="tw-block-title">{title}</h3>
      </div>
      {children}
    </div>
  );
}
function Guide({
  group,
  title,
  media,
}: {
  group: Dress['women'];
  title: string;
  media: Wedding['media'];
}) {
  if (!group) return null;
  const images = group.photo_media_ids.filter((id) => media[id]);
  if (!images.length && !group.description) return null;
  return (
    <div className="tw-dresscode-guide">
      <h4 className="tw-dresscode-guide-title">{title}</h4>
      <p className="tw-dresscode-desc">{group.description}</p>
      <div className="tw-dresscode-photos">
        {images.map((id) => (
          <picture key={id} className="tw-dresscode-photo">
            <img
              className="tw-dresscode-img"
              alt={title}
              src={media[id]}
              loading="lazy"
              decoding="async"
            />
          </picture>
        ))}
      </div>
    </div>
  );
}
function Attire({ event, wedding }: EventProps) {
  const code = dress.safeParse(
    event.dress_code ?? wedding.default_dress_code,
  ).data;
  if (!code) return null;
  const labels = eventLabels(wedding);
  return (
    <Block
      title={labels.dress_code}
      className="tw-occasion-block tw-occasion-dresscode">
      {code.title && <strong>{code.title}</strong>}
      {code.summary && <p className="tw-dresscode-summary">{code.summary}</p>}
      <div className="tw-dresscode-palette">
        {Array.from(new Set(code.color_palette)).map((color) => (
          <div className="tw-swatch" key={color}>
            <svg className="tw-swatch-chip" aria-hidden="true">
              <rect width="100%" height="100%" fill={color} />
            </svg>
            <span className="tw-swatch-label">{color}</span>
          </div>
        ))}
      </div>
      <div className="tw-dresscode-guides">
        <Guide
          group={code.women}
          title={labels.for_women}
          media={wedding.media}
        />
        <Guide group={code.men} title={labels.for_men} media={wedding.media} />
      </div>
    </Block>
  );
}
function Travel({ wedding, event }: EventProps) {
  const blocks = sections.travel_blocks.safeParse(event.travel_blocks).data;
  if (!blocks?.length) return null;
  return (
    <Block
      title={eventLabels(wedding).how_to_travel}
      className="tw-occasion-block tw-occasion-travel">
      <div className="tw-travel-grid">
        {blocks.map((item) => (
          <article key={item.id} className="tw-travel-card">
            <span className="tw-travel-category">{item.category}</span>
            <h4 className="tw-travel-title">
              <LucideIcon name={item.icon} className="tw-icon-sm" />
              <span>{item.title}</span>
            </h4>
            <p className="tw-travel-desc">{item.description}</p>
            {item.link_url && (
              <a
                className="tw-travel-link"
                href={item.link_url}
                target="_blank"
                rel="noreferrer">
                {item.link_label || item.title}
              </a>
            )}
          </article>
        ))}
      </div>
    </Block>
  );
}
function Details(props: EventProps) {
  const { wedding, event } = props;
  const labels = eventLabels(wedding);
  const rundown = sections.rundown_items.safeParse(event.rundown_items).data;
  const notes = sections.information_items.safeParse(
    event.information_items,
  ).data;
  return (
    <article className="tw-occasion-panel-body">
      <div className="tw-occasion-venue">
        <Venue {...props} />
      </div>
      <MotionReveal className="tw-occasion-blocks">
        <div className="tw-occasion-split">
          {!!rundown?.length && (
            <Block
              title={labels.rundown}
              className="tw-occasion-block tw-occasion-rundown">
              <ol className="tw-rundown-list">
                {rundown.map((item) => (
                  <li key={item.id} className="tw-rundown-item">
                    <span className="tw-rundown-time">
                      {[item.start_time, item.end_time]
                        .filter(Boolean)
                        .join(' – ')}
                    </span>
                    <div className="tw-rundown-content">
                      <strong className="tw-rundown-title">{item.title}</strong>
                      <p className="tw-rundown-desc">{item.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Block>
          )}
          {!!notes?.length && (
            <Block
              title={labels.information}
              className="tw-occasion-block tw-occasion-info">
              <ul className="tw-info-list">
                {notes.map((item) => (
                  <li key={item.id} className="tw-info-item">
                    <strong className="tw-info-title">
                      <LucideIcon name={item.icon} className="tw-icon-sm" />
                      <span>{item.title}</span>
                    </strong>
                    <p className="tw-info-body">{item.body}</p>
                  </li>
                ))}
              </ul>
            </Block>
          )}
        </div>
        <Attire {...props} />
        <Travel {...props} />
      </MotionReveal>
    </article>
  );
}
export function Events({ wedding }: { wedding: Wedding }) {
  const { occasions } = wedding;
  if (!occasions.length) return null;
  return (
    <section
      id="tw-occasions"
      className="tw-section tw-occasions tw-events-detail-section">
      <div className="tw-container">
        {occasions.length === 1 ? (
          <Details event={occasions[0]} wedding={wedding} />
        ) : (
          <Tabs className="tw-occasion-tabs" defaultValue={occasions[0].id}>
            <TabsList
              className="tw-occasion-tabs-list"
              aria-label={copy[wedding.locale].events}>
              {occasions.map((event) => (
                <TabsTab
                  key={event.id}
                  className="tw-occasion-tab"
                  value={event.id}>
                  <span className="tw-occasion-tab-title">{event.title}</span>
                  <span className="tw-occasion-tab-meta">
                    {schedule({ event, wedding }).day}
                  </span>
                </TabsTab>
              ))}
            </TabsList>
            <div className="tw-occasion-panels">
              {occasions.map((event) => (
                <TabsPanel
                  key={event.id}
                  className="tw-occasion-panel"
                  value={event.id}>
                  <Details wedding={wedding} event={event} />
                </TabsPanel>
              ))}
            </div>
          </Tabs>
        )}
      </div>
    </section>
  );
}
