import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type Ref,
  type RefCallback,
} from 'react';
import type { EquipmentGroup } from '@/state/equipmentGrouping';

export interface EquipmentListHandle {
  focusFirstPiece: () => void;
  selectFirstPiece: () => void;
  focusGroup: (groupId: string) => void;
}

type TreeNodeDescriptor =
  | { key: string; kind: 'group'; groupId: string }
  | { key: string; kind: 'piece'; pieceId: string; groupId: string };

interface UseEquipmentTreeOptions {
  groups: readonly EquipmentGroup[];
  hasActiveQuery: boolean;
  selectedPieceId: string | null;
  hoveredPieceId: string | null;
  onSelectPiece: (pieceId: string) => void;
  onHoverPiece: (pieceId: string | null) => void;
  ref?: Ref<EquipmentListHandle>;
}

export function useEquipmentTree({
  groups,
  hasActiveQuery,
  selectedPieceId,
  hoveredPieceId,
  onSelectPiece,
  onHoverPiece,
  ref,
}: UseEquipmentTreeOptions) {
  const [collapsedGroupKeys, setCollapsedGroupKeys] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [activeNodeKey, setActiveNodeKey] = useState<string | null>(null);
  const [pendingFocusKey, setPendingFocusKey] = useState<string | null>(null);

  const nodeElementsRef = useRef<Map<string, HTMLElement>>(new Map());
  const nodeRefCallbacksRef = useRef<Map<string, RefCallback<HTMLElement>>>(new Map());
  const internalHoveredIdRef = useRef<string | null>(null);
  const onHoverPieceRef = useRef(onHoverPiece);

  useEffect(() => {
    onHoverPieceRef.current = onHoverPiece;
  }, [onHoverPiece]);

  const getNodeRef = useCallback((key: string): RefCallback<HTMLElement> => {
    let callback = nodeRefCallbacksRef.current.get(key);
    if (!callback) {
      callback = (element) => {
        if (element) {
          nodeElementsRef.current.set(key, element);
        } else {
          nodeElementsRef.current.delete(key);
        }
      };
      nodeRefCallbacksRef.current.set(key, callback);
    }
    return callback;
  }, []);

  const isGroupCollapsed = useCallback(
    (groupKey: string) => !hasActiveQuery && collapsedGroupKeys.has(groupKey),
    [collapsedGroupKeys, hasActiveQuery],
  );

  const visibleNodes: TreeNodeDescriptor[] = useMemo(() => {
    const nodes: TreeNodeDescriptor[] = [];
    for (const group of groups) {
      nodes.push({ key: group.key, kind: 'group', groupId: group.id });
      if (!isGroupCollapsed(group.key)) {
        for (const piece of group.items) {
          nodes.push({
            key: `piece:${piece.id}`,
            kind: 'piece',
            pieceId: piece.id,
            groupId: group.id,
          });
        }
      }
    }
    return nodes;
  }, [groups, isGroupCollapsed]);

  const focusNodeByKey = useCallback((key: string) => {
    setActiveNodeKey(key);
    const element = nodeElementsRef.current.get(key);
    if (element) {
      element.focus();
      element.scrollIntoView?.({ block: 'nearest' });
    } else {
      setPendingFocusKey(key);
    }
  }, []);

  const toggleGroup = useCallback(
    (groupKey: string) => {
      if (hasActiveQuery) return;
      setCollapsedGroupKeys((prev) => {
        const next = new Set(prev);
        if (next.has(groupKey)) {
          next.delete(groupKey);
        } else {
          next.add(groupKey);
        }
        return next;
      });
    },
    [hasActiveQuery],
  );

  const expandGroup = useCallback((groupKey: string) => {
    setCollapsedGroupKeys((prev) => {
      if (!prev.has(groupKey)) return prev;
      const next = new Set(prev);
      next.delete(groupKey);
      return next;
    });
  }, []);

  const collapseGroup = useCallback(
    (groupKey: string) => {
      if (hasActiveQuery) return;
      setCollapsedGroupKeys((prev) => {
        if (prev.has(groupKey)) return prev;
        const next = new Set(prev);
        next.add(groupKey);
        return next;
      });
    },
    [hasActiveQuery],
  );

  useEffect(() => {
    if (!pendingFocusKey) return;
    const element = nodeElementsRef.current.get(pendingFocusKey);
    if (element) {
      setPendingFocusKey(null);
      element.focus();
      element.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    if (!visibleNodes.some((node) => node.key === pendingFocusKey)) {
      setPendingFocusKey(null);
    }
  }, [pendingFocusKey, visibleNodes]);

  useImperativeHandle(
    ref,
    () => ({
      focusFirstPiece: () => {
        const firstGroup = groups[0];
        const firstPiece = firstGroup?.items[0];
        if (!firstGroup || !firstPiece) return;
        const pieceKey = `piece:${firstPiece.id}`;
        if (isGroupCollapsed(firstGroup.key)) {
          expandGroup(firstGroup.key);
          setActiveNodeKey(pieceKey);
          setPendingFocusKey(pieceKey);
        } else {
          focusNodeByKey(pieceKey);
        }
      },
      selectFirstPiece: () => {
        const firstPiece = groups[0]?.items[0];
        if (firstPiece) {
          onSelectPiece(firstPiece.id);
        }
      },
      focusGroup: (groupId: string) => {
        const target = groups.find((group) => group.id === groupId);
        if (!target) return;
        expandGroup(target.key);
        focusNodeByKey(target.key);
      },
    }),
    [expandGroup, focusNodeByKey, groups, isGroupCollapsed, onSelectPiece],
  );

  const hasGroups = groups.length > 0;

  useEffect(() => {
    if (!hasGroups && internalHoveredIdRef.current !== null) {
      internalHoveredIdRef.current = null;
      onHoverPieceRef.current(null);
    }
  }, [hasGroups]);

  useEffect(
    () => () => {
      if (internalHoveredIdRef.current !== null) {
        internalHoveredIdRef.current = null;
        onHoverPieceRef.current(null);
      }
    },
    [],
  );

  useEffect(() => {
    if (!hoveredPieceId) return;
    if (internalHoveredIdRef.current === hoveredPieceId) return;
    internalHoveredIdRef.current = null;
    const element = nodeElementsRef.current.get(`piece:${hoveredPieceId}`);
    element?.scrollIntoView?.({ block: 'nearest' });
  }, [hoveredPieceId]);

  const handleInternalHover = useCallback(
    (pieceId: string | null) => {
      internalHoveredIdRef.current = pieceId;
      onHoverPiece(pieceId);
    },
    [onHoverPiece],
  );

  const handleTreeMouseLeave = useCallback(() => {
    internalHoveredIdRef.current = null;
    onHoverPiece(null);
  }, [onHoverPiece]);

  const handleTreeBlur = useCallback(
    (event: FocusEvent<HTMLUListElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
        internalHoveredIdRef.current = null;
        onHoverPiece(null);
      }
    },
    [onHoverPiece],
  );

  const rovingKey = useMemo(() => {
    if (activeNodeKey && visibleNodes.some((node) => node.key === activeNodeKey)) {
      return activeNodeKey;
    }
    if (selectedPieceId) {
      const selectedKey = `piece:${selectedPieceId}`;
      if (visibleNodes.some((node) => node.key === selectedKey)) {
        return selectedKey;
      }
    }
    const firstPiece = visibleNodes.find((node) => node.kind === 'piece');
    return firstPiece?.key ?? visibleNodes[0]?.key ?? null;
  }, [activeNodeKey, selectedPieceId, visibleNodes]);

  const handleTreeKeyDown = useCallback(
    (nodeKey: string, event: KeyboardEvent<HTMLElement>) => {
      const idx = visibleNodes.findIndex((node) => node.key === nodeKey);
      if (idx === -1) return;
      const node = visibleNodes[idx];

      switch (event.key) {
        case 'ArrowDown': {
          event.preventDefault();
          const next = visibleNodes[idx + 1];
          if (next) {
            focusNodeByKey(next.key);
          }
          break;
        }
        case 'ArrowUp': {
          event.preventDefault();
          const prev = visibleNodes[idx - 1];
          if (prev) {
            focusNodeByKey(prev.key);
          }
          break;
        }
        case 'Home': {
          event.preventDefault();
          if (visibleNodes[0]) {
            focusNodeByKey(visibleNodes[0].key);
          }
          break;
        }
        case 'End': {
          event.preventDefault();
          const last = visibleNodes[visibleNodes.length - 1];
          if (last) {
            focusNodeByKey(last.key);
          }
          break;
        }
        case 'ArrowLeft': {
          event.preventDefault();
          if (node.kind === 'group') {
            if (!isGroupCollapsed(node.key)) {
              collapseGroup(node.key);
            }
          } else {
            const parentGroup = groups.find((group) => group.id === node.groupId);
            if (parentGroup) {
              focusNodeByKey(parentGroup.key);
            }
          }
          break;
        }
        case 'ArrowRight': {
          event.preventDefault();
          if (node.kind === 'group') {
            if (isGroupCollapsed(node.key)) {
              expandGroup(node.key);
            } else {
              const targetGroup = groups.find((group) => group.key === node.key);
              const firstChild = targetGroup?.items[0];
              if (firstChild) {
                focusNodeByKey(`piece:${firstChild.id}`);
              }
            }
          }
          break;
        }
        case 'Enter':
        case ' ': {
          event.preventDefault();
          if (node.kind === 'group') {
            toggleGroup(node.key);
          } else {
            onSelectPiece(node.pieceId);
          }
          break;
        }
        default:
          break;
      }
    },
    [
      collapseGroup,
      expandGroup,
      focusNodeByKey,
      groups,
      isGroupCollapsed,
      onSelectPiece,
      toggleGroup,
      visibleNodes,
    ],
  );

  const handleRowFocus = useCallback((pieceId: string) => {
    setActiveNodeKey(`piece:${pieceId}`);
  }, []);

  const handleRowKeyDown = useCallback(
    (pieceId: string, event: KeyboardEvent<HTMLElement>) => {
      handleTreeKeyDown(`piece:${pieceId}`, event);
    },
    [handleTreeKeyDown],
  );

  const handleGroupClick = useCallback(
    (groupKey: string, element: HTMLElement) => {
      setActiveNodeKey(groupKey);
      element.focus();
      toggleGroup(groupKey);
    },
    [toggleGroup],
  );

  const handleGroupFocus = useCallback(
    (groupKey: string) => {
      setActiveNodeKey(groupKey);
      handleInternalHover(null);
    },
    [handleInternalHover],
  );

  return {
    rovingKey,
    isGroupCollapsed,
    getNodeRef,
    handleInternalHover,
    handleTreeMouseLeave,
    handleTreeBlur,
    handleTreeKeyDown,
    handleRowFocus,
    handleRowKeyDown,
    handleGroupClick,
    handleGroupFocus,
  };
}
