import { useLayoutEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import PagerView from "react-native-pager-view";
import { AppPagerScrollBehavior } from "../../constants/scroll";
import { CURRENT_PAGE_INDEX, useMonthPager } from "../../hooks/useMonthPager";
import type { MonthCalendarPagerProps } from "./monthCalendarPagerTypes";
import type { MonthPage } from "./monthCalendarPagerUtils";
import { MonthCalendarSection } from "./MonthCalendarSection";

const PAGE_SLOTS = ["previous", "current", "next"] as const;

type Props = MonthCalendarPagerProps & {
  active: boolean;
  geometryKey: string;
  resetRevision?: number;
  pages: MonthPage[];
  onHeightChange: (key: string, height: number) => void;
};

export function CalendarSwipeViewport(props: Props) {
  const { active, geometryKey, resetRevision, pages } = props;
  const userDragged = useRef(false);
  const pendingSwipe = useRef(false);
  const pagePosition = useRef<number>(CURRENT_PAGE_INDEX);
  const pager = useMonthPager(() => {
    userDragged.current = false;
    pagePosition.current = CURRENT_PAGE_INDEX;
  });
  const previousLifecycle = useRef({ active, resetRevision });
  const currentProps = useRef(props);
  currentProps.current = props;
  const currentPage = pages[CURRENT_PAGE_INDEX];

  useLayoutEffect(() => {
    const lifecycleChanged =
      active !== previousLifecycle.current.active ||
      resetRevision !== previousLifecycle.current.resetRevision;
    const needsRecenter =
      lifecycleChanged ||
      userDragged.current ||
      pendingSwipe.current ||
      pagePosition.current !== CURRENT_PAGE_INDEX;
    previousLifecycle.current = { active, resetRevision };
    userDragged.current = false;
    pendingSwipe.current = false;
    pagePosition.current = CURRENT_PAGE_INDEX;
    if (needsRecenter) pager.ref.current?.setPageWithoutAnimation(CURRENT_PAGE_INDEX);
  }, [active, geometryKey, resetRevision]);

  const canInteract = () =>
    currentProps.current.active &&
    currentProps.current.geometryKey === geometryKey &&
    currentProps.current.resetRevision === resetRevision;
  const finishSwipe = () => {
    if (!canInteract() || !userDragged.current || pendingSwipe.current) return;
    userDragged.current = false;
    const offset = Math.round(pagePosition.current) - CURRENT_PAGE_INDEX;
    if (offset !== -1 && offset !== 1) return;
    pendingSwipe.current = true;
    props.onMoveMonth(offset);
  };

  return (
    <PagerView
      key={currentPage.key}
      {...pager}
      {...AppPagerScrollBehavior}
      orientation="horizontal"
      scrollEnabled={active}
      style={[styles.viewport, { height: currentPage.height }]}
      onPageScrollStateChanged={(event) => {
        if (!canInteract() || pendingSwipe.current) return;
        if (event.nativeEvent.pageScrollState === "dragging") userDragged.current = true;
        else if (event.nativeEvent.pageScrollState === "idle") finishSwipe();
      }}
      onPageScroll={(event) => {
        if (canInteract() && userDragged.current && !pendingSwipe.current) {
          pagePosition.current = event.nativeEvent.position + event.nativeEvent.offset;
        }
      }}
      onPageSelected={(event) => {
        if (!canInteract() || !userDragged.current || pendingSwipe.current) return;
        pagePosition.current = event.nativeEvent.position;
      }}
    >
      {pages.map((page, index) => (
        <View
          key={PAGE_SLOTS[index]}
          collapsable={false}
          accessibilityElementsHidden={index !== CURRENT_PAGE_INDEX}
          importantForAccessibility={index === CURRENT_PAGE_INDEX ? "auto" : "no-hide-descendants"}
        >
          <MonthCalendarSection
            page={page}
            heatmapMode={props.heatmapMode}
            isReadOnlyDueToPlanLimit={props.isReadOnlyDueToPlanLimit ?? false}
            onCalendarHeightChange={props.onHeightChange}
            selectedDate={props.selectedDate}
            selectedWeekRef={index === CURRENT_PAGE_INDEX ? props.selectedWeekRef : undefined}
            onSelectDate={(date) => {
              if (
                canInteract() &&
                !userDragged.current &&
                !pendingSwipe.current &&
                index === CURRENT_PAGE_INDEX
              )
                props.onSelectDate(date);
            }}
          />
        </View>
      ))}
    </PagerView>
  );
}

const styles = StyleSheet.create({
  // Keep the pager height independent of its page content measurements.
  viewport: { position: "absolute", top: 0, left: 0, right: 0 },
});
