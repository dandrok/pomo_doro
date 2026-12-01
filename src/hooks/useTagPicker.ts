import { useState, useCallback } from "react";
import {
  CUSTOM_TAG_OPTION,
  getAvailableTags,
  applyTextInput,
  type TextKeyModifiers,
} from "@utils";

export const MAX_CUSTOM_TAG_LENGTH = 20;

/** Reusable tag selector + inline `[Custom...]` buffer state shared across forms. */
export const useTagPicker = (initialTag?: string) => {
  const [tagList, setTagList] = useState<string[]>(getAvailableTags);

  const resolveInitialState = (list: string[], tagName?: string) => {
    if (!tagName) return { index: 0, custom: "" };
    const exact = list.indexOf(tagName);
    if (exact !== -1) return { index: exact, custom: "" };
    const customIdx = list.indexOf(CUSTOM_TAG_OPTION);
    return {
      index: customIdx !== -1 ? customIdx : 0,
      custom: tagName,
    };
  };

  const initial = resolveInitialState(tagList, initialTag);
  const [tagIndex, setTagIndex] = useState(initial.index);
  const [customTagText, setCustomTagText] = useState(initial.custom);

  const isCustomTagSelected = tagList[tagIndex] === CUSTOM_TAG_OPTION;
  const displayTag = isCustomTagSelected
    ? customTagText || "Type custom tag..."
    : (tagList[tagIndex] ?? "General");

  const cycleTag = useCallback(
    (delta: number) => {
      setTagIndex((prev) => (prev + delta + tagList.length) % tagList.length);
    },
    [tagList.length],
  );

  const cycleConcreteTag = useCallback(() => {
    const concrete = tagList.filter((t) => t !== CUSTOM_TAG_OPTION);
    if (concrete.length === 0) return;
    const current = tagList[tagIndex];
    const currPos = current ? concrete.indexOf(current) : -1;
    const nextTag = concrete[(currPos + 1) % concrete.length]!;
    const nextIdx = tagList.indexOf(nextTag);
    if (nextIdx !== -1) setTagIndex(nextIdx);
  }, [tagList, tagIndex]);

  const setTagByName = useCallback(
    (tagName?: string) => {
      const next = resolveInitialState(tagList, tagName);
      setTagIndex(next.index);
      setCustomTagText(next.custom);
    },
    [tagList],
  );

  const refreshTags = useCallback((tagName?: string) => {
    const fresh = getAvailableTags();
    setTagList(fresh);
    const next = resolveInitialState(fresh, tagName);
    setTagIndex(next.index);
    setCustomTagText(next.custom);
  }, []);

  const handleCustomInput = useCallback(
    (input: string, key: TextKeyModifiers) => {
      if (!isCustomTagSelected) return;
      setCustomTagText((prev) =>
        applyTextInput(prev, input, key, MAX_CUSTOM_TAG_LENGTH),
      );
    },
    [isCustomTagSelected],
  );

  const resolveTag = useCallback((): string => {
    if (isCustomTagSelected) {
      return customTagText.trim() || "General";
    }
    return tagList[tagIndex] ?? "General";
  }, [isCustomTagSelected, customTagText, tagList, tagIndex]);

  return {
    isCustomTagSelected,
    displayTag,
    cycleTag,
    cycleConcreteTag,
    setTagByName,
    refreshTags,
    handleCustomInput,
    resolveTag,
  };
};
