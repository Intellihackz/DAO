/** What tells whether a quest runs, and until when. */
interface Dated {
  stage: string;
  end?: Date;
}

/** The quest under way: the one that ends first, if two ever run. */
export const liveQuest = <Quest extends Dated>(
  quests: readonly Quest[],
): (Quest & { end: Date }) | undefined =>
  quests
    .filter((quest) => quest.stage === "live")
    .flatMap((quest) => (quest.end ? [{ ...quest, end: quest.end }] : []))
    .sort((a, b) => a.end.getTime() - b.end.getTime())[0];
