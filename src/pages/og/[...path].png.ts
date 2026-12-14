// Static link-preview images: /og/<page path>.png, one per page.
import type { APIRoute } from 'astro';
import { allCards, renderCard, type Card } from '../../lib/og';

export function getStaticPaths() {
  return allCards().map(({ path, card }) => ({ params: { path }, props: { card } }));
}

export const GET: APIRoute = async ({ props }) => {
  const png = await renderCard((props as { card: Card }).card);
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
