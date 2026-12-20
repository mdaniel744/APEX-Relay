"use client";

import { useState, type FormEvent } from "react";
import { BadgeCheck, ChevronDown, Star } from "lucide-react";
import {
  reviewSummary,
  type PublicReview,
  type Review,
  type ReviewOption,
} from "../lib/reviews";
import { ask, message } from "./request";

type Purchase = { id: string; token: string; reviewOptions?: ReviewOption[] };
const date = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function Stars({ value }: { value: number }) {
  return (
    <span
      role="img"
      aria-label={value + " out of 5 stars"}
      className="review-stars"
    >
      <span aria-hidden="true">★★★★★</span>
      <span aria-hidden="true" style={{ width: value * 20 + "%" }}>
        ★★★★★
      </span>
    </span>
  );
}
export function Rating({
  rating,
}: {
  rating?: { average: number; count: number };
}) {
  return rating?.count ? (
    <span className="review-rating">
      <Stars value={rating.average} />
      <b>{rating.average.toFixed(1)}</b>
      <span>
        {rating.count} {rating.count === 1 ? "review" : "reviews"}
      </span>
    </span>
  ) : null;
}

function RatingPicker({
  rating,
  rate,
  busy,
}: {
  rating: number;
  rate: (value: number) => void;
  busy: boolean;
}) {
  const [hover, preview] = useState(0);
  return (
    <fieldset disabled={busy}>
      <legend>Your rating</legend>
      <div
        className="review-picker"
        onPointerLeave={() => preview(0)}
        onKeyDown={() => preview(0)}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse" && !busy) preview(n);
            }}
          >
            <input
              type="radio"
              name="rating"
              required
              value={n}
              checked={rating === n}
              aria-label={n + (n === 1 ? " star" : " stars")}
              onChange={() => {
                preview(0);
                rate(n);
              }}
            />
            <Star
              size={28}
              aria-hidden
              fill={(hover || rating) >= n ? "currentColor" : "none"}
            />
          </label>
        ))}
        <b aria-hidden>{hover || rating ? (hover || rating) + " / 5" : ""}</b>
      </div>
    </fieldset>
  );
}

function WriteReview({ order, item }: { order: Purchase; item: ReviewOption }) {
  const [rating, rate] = useState(0);
  const [busy, sending] = useState(false);
  const [error, report] = useState("");
  const [sent, confirm] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    sending(true);
    report("");
    try {
      await ask("review", {
        id: order.id,
        token: order.token,
        review: {
          sku: item.sku,
          rating,
          nickname: form.get("nickname"),
          title: form.get("title"),
          body: form.get("body"),
        },
      });
      confirm(true);
    } catch (e) {
      report(message(e));
    } finally {
      sending(false);
    }
  }
  if (sent)
    return (
      <p role="status" className="review-notice">
        <BadgeCheck size={20} /> Thank you. Your review is awaiting moderation.
      </p>
    );
  if (item.status !== "available")
    return (
      <p className="muted">
        {item.status === "pending"
          ? "Your review is awaiting moderation."
          : item.status === "published"
            ? "Your review was published."
            : "Your review was declined."}
      </p>
    );
  return (
    <form className="review-form" onSubmit={submit}>
      <RatingPicker rating={rating} rate={rate} busy={busy} />
      <label>
        Public nickname
        <input
          name="nickname"
          autoComplete="off"
          required
          minLength={2}
          maxLength={40}
        />
      </label>
      <label>
        Title (optional)
        <input name="title" maxLength={100} />
      </label>
      <label className="review-wide">
        Your experience
        <textarea
          name="body"
          rows={4}
          required
          minLength={10}
          maxLength={2000}
          placeholder="How did it fit? What worked well and what would you change?"
        />
      </label>
      <small className="review-wide">
        Your nickname and review will be public after moderation. Leave out
        contact details, addresses and order numbers. All ratings are welcome.
      </small>
      {error && (
        <p role="alert" className="review-wide">
          {error}
        </p>
      )}
      <button disabled={busy} className="primary">
        {busy ? "Submitting…" : "Submit review"}
      </button>
    </form>
  );
}
export function OrderReviews({ order }: { order: Purchase }) {
  if (!order.reviewOptions?.length) return null;
  return (
    <section className="order-reviews">
      <h2>Review your gear</h2>
      {order.reviewOptions.map((item) => (
        <details key={item.slug}>
          <summary>
            {item.name}
            <ChevronDown size={18} />
          </summary>
          <WriteReview order={order} item={item} />
        </details>
      ))}
    </section>
  );
}

function ProductReviewForm({ slug, sku }: { slug: string; sku: string }) {
  const [rating, rate] = useState(0);
  const [busy, sending] = useState(false);
  const [error, report] = useState("");
  const [sent, confirm] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || sent) return;
    const form = new FormData(event.currentTarget);
    const comment = String(form.get("comment") ?? "").trim();
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    if (!rating) return report("Select a rating from 1 to 5 stars.");
    if (!comment) return report("Please add a comment.");
    if (!name) return report("Please enter your name.");
    sending(true);
    report("");
    try {
      await ask("product-review", { slug, sku, rating, comment, name, email });
      confirm(true);
    } catch (e) {
      report(message(e));
    } finally {
      sending(false);
    }
  }
  if (sent)
    return (
      <div role="status" className="review-panel review-notice">
        <BadgeCheck size={23} aria-hidden />
        <div>
          <h3>Thank you for your review</h3>
          <p>
            Your review is pending approval. It will appear here once approved.
          </p>
        </div>
      </div>
    );
  return (
    <form
      method="post"
      className="review-panel review-form"
      aria-labelledby="write-review"
      onSubmit={submit}
      aria-busy={busy}
    >
      <h3 id="write-review" className="review-wide">
        Write a review
      </h3>
      <RatingPicker rating={rating} rate={rate} busy={busy} />
      <label className="review-wide">
        Comment
        <textarea
          name="comment"
          rows={3}
          required
          maxLength={2000}
          disabled={busy}
          placeholder="What did you like? What could be better?"
        />
      </label>
      <label>
        Name
        <input
          name="name"
          required
          autoComplete="name"
          disabled={busy}
          maxLength={80}
        />
      </label>
      <label>
        Email
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          disabled={busy}
          maxLength={254}
          aria-describedby="review-privacy"
        />
      </label>
      <small id="review-privacy" className="review-wide">
        Your name and review will appear after approval. Your email stays
        private.
      </small>
      {error && (
        <p className="review-wide" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="primary review-wide" disabled={busy}>
        {busy ? "Submitting…" : "Submit review"}
      </button>
    </form>
  );
}
function ReviewText({ review: r }: { review: PublicReview }) {
  return (
    <div className="review-copy">
      <div className="row wrapitems">
        <Stars value={r.rating} />
        {r.title && <h3>{r.title}</h3>}
      </div>
      <p>{r.body}</p>
      <div className="review-byline">
        <b>{r.nickname}</b>
        {r.verified !== false && (
          <span>
            <BadgeCheck size={16} /> Verified purchase
          </span>
        )}
        <time dateTime={new Date(r.created).toISOString()}>
          {date.format(r.created)}
        </time>
      </div>
    </div>
  );
}
export function CustomerReviews({
  reviews,
  slug,
  sku,
}: {
  reviews: PublicReview[];
  slug: string;
  sku: string;
}) {
  const [sort, change] = useState("recent");
  const { count, average, distribution } = reviewSummary(reviews);
  const list =
    sort === "recent"
      ? reviews
      : [...reviews].sort((a, b) =>
          sort === "high" ? b.rating - a.rating : a.rating - b.rating,
        );
  return (
    <section
      id="reviews"
      className="customer-reviews"
      aria-labelledby="reviews-heading"
    >
      <div className="review-intro">
        <h2 id="reviews-heading">Customer reviews</h2>
        {count ? (
          <>
            <Rating rating={{ average, count }} />
            <div className="review-bars">
              {[5, 4, 3, 2, 1].map((stars) => (
                <div key={stars}>
                  <span>
                    {stars} {stars === 1 ? "star" : "stars"}
                  </span>
                  <meter
                    min="0"
                    max={count}
                    value={distribution[stars]}
                    aria-label={stars + " star reviews"}
                  />
                  <span>{distribution[stars]}</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p>
            No reviews yet. Be the first to share your experience with this
            product.
          </p>
        )}
      </div>
      <ProductReviewForm key={slug} slug={slug} sku={sku} />
      {count > 0 && (
        <div className="review-list">
          <label>
            Sort by
            <select value={sort} onChange={(e) => change(e.target.value)}>
              <option value="recent">Most recent</option>
              <option value="high">Highest rating</option>
              <option value="low">Lowest rating</option>
            </select>
          </label>
          {list.map((r) => (
            <article key={r.id} id={"review-" + r.id}>
              <ReviewText review={r} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function ReviewDesk({
  reviews,
  post,
}: {
  reviews: Review[];
  post: (a: string, data: object) => Promise<void>;
}) {
  const [filter, change] = useState<Review["status"]>("pending");
  const [busy, setBusy] = useState(false);
  const queue = reviews.filter((r) => r.status === filter);
  async function decide(id: string, status: "published" | "rejected") {
    if (busy) return;
    setBusy(true);
    try {
      await post("moderate-review", { id, status });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="box stack review-desk">
      <h2>Product reviews</h2>
      <p>
        Publish honest feedback at every rating. Check for private details such
        as names, addresses and contact information. Reject only spam, personal
        data, abuse or unrelated content.
      </p>
      <div className="pills">
        {(["pending", "published", "rejected"] as const).map((key) => (
          <button
            key={key}
            aria-pressed={key === filter}
            onClick={() => change(key)}
          >
            {key[0].toUpperCase() + key.slice(1)} (
            {reviews.filter((r) => r.status === key).length})
          </button>
        ))}
      </div>
      {queue.length === 0 && <p>No {filter} reviews.</p>}
      {queue.map((r) => (
        <article key={r.id} className="stack">
          <a
            className="under"
            href={
              r.productPath ||
              "/products/" + r.slug + "?variant=" + encodeURIComponent(r.sku)
            }
          >
            {r.productName || r.slug} {r.sku && " · " + r.sku}
          </a>
          <ReviewText review={r} />
          <div className="row">
            {filter !== "published" && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() => decide(r.id, "published")}
              >
                Publish
              </button>
            )}
            {filter !== "rejected" && (
              <button
                className="under"
                disabled={busy}
                onClick={() => decide(r.id, "rejected")}
              >
                {filter === "published" ? "Unpublish" : "Reject"}
              </button>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
