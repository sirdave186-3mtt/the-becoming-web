import { supabase } from '@/lib/supabase';
import ResourcesClient, { SlideDeck, STATIC_DECKS } from '@/components/ResourcesClient';

export const dynamic = 'force-dynamic';

export const metadata = {
    title: 'Resource Hub | Curated Growth Decks & Frameworks',
    description:
        'Access the official slide decks, weekly prompts, and foundational frameworks delivered by Dr. Immanuelson Sam during our Sunday Sessions.',
};

export default async function ResourcesPage() {
    let dynamicDecks: SlideDeck[] = [];

    try {
        const { data, error } = await supabase
            .from('resource_decks')
            .select('*')
            .order('created_at', { ascending: false });

        if (!error && data) {
            dynamicDecks = data.map((d: any) => ({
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
        } else if (error) {
            console.error('[Supabase Resource Decks Error]:', error.message);
        }
    } catch (err: any) {
        console.error('[ResourcesPage Fetch Error]:', err?.message || err);
    }

    // Merge dynamic decks (latest first) with the core static decks
    const mergedDecks: SlideDeck[] = [...dynamicDecks, ...STATIC_DECKS];

    return <ResourcesClient decks={mergedDecks} />;
}
