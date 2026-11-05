'use client';

import { FormEvent, useState } from 'react';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import type { PublicOfferDto } from '@repo/marketplace-contracts';
import { AddRecommendedCardsToCart, BestOfferAction } from '@/components/marketplace-offers';

const suggestions = [
  { title: 'Lower the setup cost', detail: 'Trade a narrow four-cost setup card for a flexible two-cost engine.', delta: '+8 consistency' },
  { title: 'Add one clean answer', detail: 'Your interaction is light against permanent-based engines.', delta: '+6 resilience' },
  { title: 'Protect the core plan', detail: 'A low-cost protection slot keeps the deck’s best turn intact.', delta: '+4 conversion' },
];

export function RecommendationDemo({ offers = [] }: { offers?: PublicOfferDto[] }) {
  const [goal, setGoal] = useState('Improve consistency');
  const [analyzed, setAnalyzed] = useState(false);
  function submit(event: FormEvent) { event.preventDefault(); setAnalyzed(true); }
  return <div className="recommendation-demo"><form className="form-card" onSubmit={submit}><Sparkles /><h2>What should this deck do better?</h2><label>Primary goal<select className="field" value={goal} onChange={(event) => setGoal(event.target.value)}><option>Improve consistency</option><option>Add more interaction</option><option>Reduce the budget</option><option>Strengthen the late game</option></select></label><label>Deck list or description<textarea className="field" rows={7} placeholder="Paste a list, or describe the cards and game plan…" required /></label><button className="button">Analyze this deck <ArrowRight size={17} /></button></form><div className={`recommendation-output ${analyzed ? 'is-visible' : ''}`}><p className="eyebrow">Recommendation preview</p><h2>{analyzed ? goal : 'Your upgrade path appears here'}</h2><p>{analyzed ? 'Three role-aware changes keep your plan intact while making it easier to execute.' : 'Choose a goal and add a short list to preview the recommendation experience.'}</p>{analyzed && <><div className="suggestion-list">{suggestions.map((item, index) => <article key={item.title}><span><Check /></span><div><h3>{item.title}</h3><p>{item.detail}</p>{index < offers.length ? <BestOfferAction offer={offers[index]} /> : <small>Illustrative recommendation · resolve an exact catalog card before buying</small>}</div><strong>{item.delta}</strong></article>)}</div>{offers.length > 0 && <AddRecommendedCardsToCart offers={offers} />}</>}</div><style jsx>{`.recommendation-demo{display:grid;grid-template-columns:.85fr 1.15fr;gap:26px;align-items:start}.form-card{margin:0}.form-card>svg{color:#129d88}.recommendation-output{min-height:410px;padding:34px;color:white;background:radial-gradient(circle at 80% 0,#28596a,transparent 42%),#07151b;border-radius:16px;box-shadow:0 14px 40px rgba(12,30,37,.15)}.recommendation-output>p:not(.eyebrow){color:#b9c7ca;line-height:1.55}.suggestion-list{display:grid;gap:10px;margin-top:25px}.suggestion-list article{display:grid;grid-template-columns:36px 1fr auto;gap:12px;align-items:center;padding:14px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.11);border-radius:10px}.suggestion-list span{width:32px;height:32px;display:grid;place-items:center;color:#07151b;background:#75e5cb;border-radius:50%}.suggestion-list svg{width:17px}.suggestion-list h3,.suggestion-list p{margin:0}.suggestion-list h3{font-size:.9rem}.suggestion-list p{font-size:.75rem!important}.suggestion-list small{display:block;color:#b9c7ca;margin-top:8px}.suggestion-list strong{color:#75e5cb;font-size:.75rem}.field{resize:vertical}@media(max-width:780px){.recommendation-demo{grid-template-columns:1fr}.suggestion-list article{grid-template-columns:36px 1fr}.suggestion-list strong{grid-column:2}}`}</style></div>;
}
