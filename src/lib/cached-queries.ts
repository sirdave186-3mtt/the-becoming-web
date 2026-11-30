import { unstable_cache } from 'next/cache';
import { supabase } from '@/lib/supabase';
import { SlideDeck } from '@/components/ResourcesClient';

export const getCachedCommunityStats = unstable_cache(
    async () => {
        // 1. Fetch total count strictly from 'becomers'
        const { count, error } = await supabase
            .from('becomers')
            .select('*', { count: 'exact', head: true });

        if (error) {
            console.error('[Stats Error]:', error);
            return { totalMembers: 1, countryCounts: {} };
        }

        // 2. Fetch country breakdown strictly from 'becomers' for the map
        const { data: membersData, error: mapError } = await supabase
            .from('becomers')
            .select('country');

        const countryCounts: Record<string, number> = {};
        if (!mapError && membersData) {
            membersData.forEach((member) => {
                if (member.country) {
                    countryCounts[member.country] = (countryCounts[member.country] || 0) + 1;
                }
            });
        }

        return {
            totalMembers: count || 0,
            countryCounts,
        };
    },
    ['community-stats'],
    { tags: ['community-stats'], revalidate: 3600 }
);

export const getCachedResourceDecks = unstable_cache(
    async (): Promise<SlideDeck[]> => {
        try {
            const { data, error } = await supabase
                .from('resource_decks')
                .select('*')
                .order('created_at', { ascending: false });

            if (error || !data) {
                if (error) {
                    console.error('[Supabase Resource Decks Error]:', error.message);
                }
                return [];
            }

            return data.map((d: any) => ({
                id: d.id,
                title: d.title,
                subtitle: d.subtitle,
                session: d.session,
                theme: d.theme,
                description: d.description,
                pdfPath: d.pdf_path,
                frameworkSteps: Array.isArray(d.framework_steps)
                    ? d.framework_steps
                    : [],
                becomingQuestion: d.becoming_question,
                isDynamic: true,
            }));
        } catch (err: any) {
            console.error('[getCachedResourceDecks Error]:', err?.message || err);
            return [];
        }
    },
    ['resource-decks'],
    { tags: ['resource-decks'], revalidate: 60 }
);
