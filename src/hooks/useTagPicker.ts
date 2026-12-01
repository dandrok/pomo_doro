import { useState, useCallback } from "react";
import {
  CUSTOM_TAG_OPTION,
  getAvailableTags,
  type TextEditorKey,
  type TextInputState,
} from "@utils";
import { useTextInput } from "./useTextInput";

export const MAX_CUSTOM_TAG_LENGTH = 20;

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

/** Reusable tag selector + inline `[Custom...]` editor state shared across forms. */
export const useTagPicker = (initialTag?: string) => {
  const [tagList, setTagList] = useState<string[]>(getAvailableTags);
  const initial = resolveInitialState(tagList, initialTag);
  const [tagIndex, setTagIndex] = useState(initial.index);
  const customTag = useTextInput(initial.custom, MAX_CUSTOM_TAG_LENGTH);

  const isCustomTagSelected = tagList[tagIndex] === CUSTOM_TAG_OPTION;
  const canCycleWithArrows =
    !isCustomTagSelected || customTag.state.value.length === 0;
  const displayTag = isCustomTagSelected
    ? customTag.state.value || "Start typing custom tag..."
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
      customTag.setValue(next.custom);
    },
    [tagList, customTag],
  );

  const refreshTags = useCallback(
    (tagName?: string) => {
      const fresh = getAvailableTags();
      setTagList(fresh);
      const next = resolveInitialState(fresh, tagName);
      setTagIndex(next.index);
      customTag.setValue(next.custom);
    },
    [customTag],
  );

  const handleCustomInput = useCallback(
    (input: string, key: TextEditorKey): TextInputState => {
      if (!isCustomTagSelected) return customTag.state;
      return customTag.handleKey(input, key);
    },
    [isCustomTagSelected, customTag],
  );

  const resolveTag = useCallback((): string => {
    if (isCustomTagSelected) {
      return customTag.state.value.trim() || "General";
    }
    return tagList[tagIndex] ?? "General";
  }, [isCustomTagSelected, customTag.state.value, tagList, tagIndex]);

  return {
    isCustomTagSelected,
    canCycleWithArrows,
    customTagState: customTag.state,
    displayTag,
    cycleTag,
    cycleConcreteTag,
    setTagByName,
    refreshTags,
    handleCustomInput,
    resolveTag,
  };
};
