export interface SlideDeck {
    id?: string;
    title: string;
    subtitle: string;
    session: string;
    theme: string;
    description: string;
    pdfPath: string;
    frameworkSteps: string[];
    becomingQuestion: string;
    isDynamic?: boolean;
}

export const STATIC_DECKS: SlideDeck[] = [
    {
        title: 'Who Are You Becoming?',
        subtitle: 'Don’t just live. Become.',
        session: 'Sunday Session 01',
        theme: 'Habit Architecture & Intentionality',
        description:
            'The foundational keynote establishing why our future is quietly constructed through ordinary, repeated decisions rather than sudden arrivals.',
        pdfPath: '/resources/who-are-you-becoming.pdf',
        frameworkSteps: ['1. Awareness', '2. Decision', '3. Action', '4. Consistency'],
        becomingQuestion:
            'If your current habits, choices, and priorities continued for the next five years, would you be proud of the person you become?',
    },
    {
        title: 'The Person You Have Become',
        subtitle: 'The Journey Within',
        session: 'Sunday Session 03',
        theme: 'Deconstruction & Rebuilding Identity',
        description:
            'A deep dive into examining what has shaped you—unlearning inherited beliefs, dismantling excuses, and taking radical responsibility for what comes next.',
        pdfPath: '/resources/the-person-you-have-become.pdf',
        frameworkSteps: ['1. Awareness', '2. Question', '3. Unlearn', '4. Rebuild'],
        becomingQuestion:
            'What part of who you are today was shaped by a belief, environment, or experience that you have never stopped to question?',
    },
    {
        title: 'Becoming Requires Courage',
        subtitle: 'The Courage to Become',
        session: 'Sunday Session 04',
        theme: 'The Courage to Become',
        description:
            'A compelling session on breaking past fear, confronting resistance, and taking bold ownership of your personal evolution.',
        pdfPath: '/resources/becoming-requires-courage.pdf',
        frameworkSteps: ['1. Recognize', '2. Identify', '3. Understand', '4. Commit'],
        becomingQuestion:
            'What Would You Do If Fear Weren’t Deciding?',
    },
];

