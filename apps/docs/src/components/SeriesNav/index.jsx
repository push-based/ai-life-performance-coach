import React from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { usePluginData } from '@docusaurus/useGlobalData';
import { useBlogPost } from '@docusaurus/plugin-content-blog/client';

function stripBaseUrl(permalink, baseUrl) {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  if (normalizedBase && permalink.startsWith(normalizedBase)) {
    return permalink.slice(normalizedBase.length) || '/';
  }
  return permalink;
}

export default function SeriesNav({ compact = false }) {
  const { isBlogPostPage, metadata } = useBlogPost();
  const { siteConfig } = useDocusaurusContext();
  const data = usePluginData('blog-series');

  if (!isBlogPostPage || !data?.byRoute) return null;

  const route = stripBaseUrl(metadata.permalink, siteConfig.baseUrl);
  const series = data.byRoute[route];
  if (!series) return null;

  if (compact) {
    if (!series.previous && !series.next) return null;
    return (
      <nav
        className="series-nav series-nav--compact"
        aria-label={`${series.seriesTitle} series navigation`}
      >
        <div className="series-nav__pager">
          <div className="series-nav__pager-slot">
            {series.previous && (
              <Link
                to={series.previous.permalink}
                className="series-nav__pager-link"
              >
                <span className="series-nav__pager-label">
                  ← Previous (Part {series.previous.part})
                </span>
                <span className="series-nav__pager-title">
                  {series.previous.title}
                </span>
              </Link>
            )}
          </div>
          <div className="series-nav__pager-slot series-nav__pager-slot--next">
            {series.next && (
              <Link
                to={series.next.permalink}
                className="series-nav__pager-link"
              >
                <span className="series-nav__pager-label">
                  Next (Part {series.next.part}) →
                </span>
                <span className="series-nav__pager-title">
                  {series.next.title}
                </span>
              </Link>
            )}
          </div>
        </div>
      </nav>
    );
  }

  return (
    <nav
      className="series-nav"
      aria-label={`${series.seriesTitle} series navigation`}
    >
      <div className="series-nav__header">
        <div className="series-nav__meta">
          <span className="series-nav__category">{series.categoryLabel}</span>
          <span className="series-nav__progress">
            Part {series.part} of {series.total}
          </span>
        </div>
        <div className="series-nav__title">
          <Link to="/blog">{series.seriesTitle}</Link>
        </div>
      </div>

      <ol className="series-nav__list">
        {series.posts.map((post) => {
          const isCurrent = post.permalink === route;
          return (
            <li
              key={post.permalink}
              className={
                isCurrent
                  ? 'series-nav__item series-nav__item--current'
                  : 'series-nav__item'
              }
            >
              <span className="series-nav__part">Part {post.part}</span>
              {isCurrent ? (
                <span aria-current="page" className="series-nav__current-label">
                  {post.title}
                </span>
              ) : (
                <Link to={post.permalink} className="series-nav__link">
                  {post.title}
                </Link>
              )}
            </li>
          );
        })}
      </ol>

      {(series.previous || series.next) && (
        <div className="series-nav__pager">
          <div className="series-nav__pager-slot">
            {series.previous && (
              <Link
                to={series.previous.permalink}
                className="series-nav__pager-link"
              >
                <span className="series-nav__pager-label">
                  ← Part {series.previous.part}
                </span>
                <span className="series-nav__pager-title">
                  {series.previous.title}
                </span>
              </Link>
            )}
          </div>
          <div className="series-nav__pager-slot series-nav__pager-slot--next">
            {series.next && (
              <Link
                to={series.next.permalink}
                className="series-nav__pager-link"
              >
                <span className="series-nav__pager-label">
                  Part {series.next.part} →
                </span>
                <span className="series-nav__pager-title">
                  {series.next.title}
                </span>
              </Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
