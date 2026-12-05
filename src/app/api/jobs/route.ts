import { NextRequest, NextResponse } from 'next/server';
import { JobListing } from '@/lib/types';

export const runtime = 'edge';

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>|<\/li>|<\/div>|<\/h[1-6]>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get('q')?.trim() || '';
  const jobs: JobListing[] = [];

  // 1. Remotive public remote jobs API
  try {
    const remotiveUrl = query
      ? `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=15`
      : `https://remotive.com/api/remote-jobs?limit=15`;
    const res = await fetch(remotiveUrl, { next: { revalidate: 300 } });
    if (res.ok) {
      const data = await res.json();
      for (const item of data.jobs || []) {
        jobs.push({
          id: `remotive-${item.id}`,
          title: item.title || 'Untitled Role',
          company: item.company_name || 'Unknown',
          jd: stripHtml(item.description || ''),
          url: item.url,
          source: 'remotive'
        });
      }
    }
  } catch {
    // Non-blocking fallback
  }

  // 2. Arbeitnow public job board API
  try {
    const res = await fetch('https://www.arbeitnow.com/api/job-board-api', {
      next: { revalidate: 300 }
    });
    if (res.ok) {
      const data = await res.json();
      const qLower = query.toLowerCase();
      const filtered = (data.data || [])
        .filter((item: any) => {
          if (!qLower) return true;
          const hay = `${item.title || ''} ${item.description || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
          return qLower.split(/[\s,]+/).some((term) => term && hay.includes(term));
        })
        .slice(0, 15);

      for (const item of filtered) {
        jobs.push({
          id: `arbeitnow-${item.slug}`,
          title: item.title || 'Untitled Role',
          company: item.company_name || 'Unknown',
          jd: stripHtml(item.description || ''),
          url: item.url,
          source: 'arbeitnow'
        });
      }
    }
  } catch {
    // Non-blocking fallback
  }

  return NextResponse.json({ jobs });
}

