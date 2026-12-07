import { createIcon } from "@/components/ui/icon/AppIcon";

/* 닷더 아이콘 46개 (CMP-Icon). 이름은 json `name` + Icon */
export const BackIcon = createIcon("back");
export const ForwardIcon = createIcon("forward");
export const ChevronDownIcon = createIcon("chevronDown");
export const ChevronUpIcon = createIcon("chevronUp");
export const ChevronsUpDownIcon = createIcon("chevronsUpDown");
export const ExternalIcon = createIcon("external");
export const MenuIcon = createIcon("menu");
export const SearchIcon = createIcon("search");
export const PlusIcon = createIcon("plus");
export const CloseIcon = createIcon("close");
export const SidebarIcon = createIcon("sidebar");
export const ExpandIcon = createIcon("expand");
export const SettingsIcon = createIcon("settings");
export const HomeIcon = createIcon("home");
export const MoreHorizontalIcon = createIcon("moreHorizontal");
export const MoreVerticalIcon = createIcon("moreVertical");
export const GripIcon = createIcon("grip");
export const FilterIcon = createIcon("filter");
export const ViewIcon = createIcon("view");
export const ViewChangedIcon = createIcon("viewChanged");
export const OverviewIcon = createIcon("overview");
export const ProjectIcon = createIcon("project");
export const GoalIcon = createIcon("goal");
export const TaskIcon = createIcon("task");
export const MemoIcon = createIcon("memo");
export const HistoryIcon = createIcon("history");
export const StarIcon = createIcon("star");
export const StarFilledIcon = createIcon("starFilled");
export const CrownIcon = createIcon("crown");
export const CrownFilledIcon = createIcon("crownFilled");
export const CalendarIcon = createIcon("calendar");
export const ColorIcon = createIcon("color");
export const PriorityIcon = createIcon("priority");
export const PriorityHighIcon = createIcon("priorityHigh");
export const PriorityMediumIcon = createIcon("priorityMedium");
export const PriorityLowIcon = createIcon("priorityLow");
export const DeadlineChangedIcon = createIcon("deadlineChanged");
export const CheckIcon = createIcon("check");
export const DoneIcon = createIcon("done");
export const WarningIcon = createIcon("warning");
export const InfoIcon = createIcon("info");
export const MinusIcon = createIcon("minus");
export const EditIcon = createIcon("edit");
export const DuplicateIcon = createIcon("duplicate");
export const ArchiveIcon = createIcon("archive");
export const TrashIcon = createIcon("trash");

/**
 * 닷더 세트에 아직 없는 lucide 아이콘 (CHANGES-2026-12-06 3장 [확인]).
 * 쓰는 곳을 지우지 않고 남겨 둔다. 세트에 들어오면 여기서 빼고 바꾼다.
 */
export { CalendarSync, CirclePause, Link, Lock, Minimize2, Tag } from "lucide-react";
