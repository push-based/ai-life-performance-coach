import React from 'react';
import Link from '@docusaurus/Link';
import { usePluginData } from '@docusaurus/useGlobalData';

export default function SeriesHub() {
  const data = usePluginData('blog-series');
  if (!data?.categories?.length) return null;

  const nonEmptyCategories = data.categories.filter(
    (category) => category.series.length > 0,
  );
  if (nonEmptyCategories.length === 0) return null;

  return (
    <section className="series-hub" aria-label="Blog series">
      <header className="series-hub__header">
        <h1 className="series-hub__title">Blog &amp; Series</h1>
        <p className="series-hub__subtitle">
          Long-form mental models, background, and curated reading paths behind
          ai-coach. Looking for commands or configuration? See the{' '}
          <Link to="/guide/setup">operational guide</Link>.
        </p>
      </header>

      {nonEmptyCategories.map((category) => (
        <div key={category.id} className="series-hub__category">
          <div className="series-hub__category-header">
            <h2 className="series-hub__category-title">{category.label}</h2>
            <p className="series-hub__category-description">
              {category.description}
            </p>
          </div>
          <div className="series-hub__grid">
            {category.series.map((series) => (
              <article key={series.id} className="series-card">
                <div className="series-card__top">
                  <h3 className="series-card__title">{series.title}</h3>
                  <span className="series-card__count">
                    {series.posts.length === 0
                      ? 'Coming soon'
                      : `${series.posts.length} ${series.posts.length === 1 ? 'part' : 'parts'}`}
                  </span>
                </div>
                <p className="series-card__description">{series.description}</p>
                {series.posts.length > 0 ? (
                  <ol className="series-card__list">
                    {series.posts.map((post) => (
                      <li key={post.permalink} className="series-card__item">
                        <span className="series-card__part">
                          Part {post.part}
                        </span>
                        <Link
                          to={post.permalink}
                          className="series-card__link"
                        >
                          {post.title}
                        </Link>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="series-card__empty">
                    Posts in this series are being drafted.
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      ))}

      <h2 className="series-hub__recent-heading">All posts</h2>
    </section>
  );
}
