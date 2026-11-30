import { getCachedResourceDecks } from '@/lib/cached-queries';
import ResourcesClient from '@/components/ResourcesClient';
import { SlideDeck, STATIC_DECKS } from '@/lib/static-decks';

export const metadata = {
    title: 'Resource Hub | Curated Growth Decks & Frameworks',
    description:
        'Access the official slide decks, weekly prompts, and foundational frameworks delivered by Dr. Immanuelson Sam during our Sunday Sessions.',
};

export default async function ResourcesPage() {
    let dynamicDecks: SlideDeck[] = [];

    try {
        dynamicDecks = await getCachedResourceDecks();
    } catch (err: any) {
        console.error('[ResourcesPage Error]:', err?.message || err);
    }

    // Merge dynamic decks (latest first) with the core static keynotes
    const mergedDecks: SlideDeck[] = [...(dynamicDecks || []), ...STATIC_DECKS];

    return <ResourcesClient decks={mergedDecks} />;
}
