/*
 * 问题记录(应用内「顶部问题记录」)修复的回归用例:
 *   1. 成组后新组必须落在"成员最靠上者"的位置,不能抬到最顶层盖住别的组件;
 *   2. 分割图片后 tiles 必须占据原图的层级槽位,不能被追加到最顶层;
 *   3. 粘贴出来的新实例不继承"锁定纵横比";
 *   4. 切换页面时清掉离开页的选区("选择框是上个页面的");
 *   5. 形状样式记忆只记格式、不记内容(TEXT/URL/LINK/VALUE/STATE)。
 */
import { describe, expect, it } from 'vitest';
import { MathHelper } from '@app/core';
import { store } from '@app/store';
import {
    addDiagram,
    addShape,
    changeItemsAppearance,
    getSelection,
    groupItems,
    pasteItems,
    selectDiagram,
    selectItems,
    Serializer,
    splitImage,
} from '@app/wireframes/model';
import { getRememberedStyle, rememberStyle } from '@app/wireframes/model/shape-style-memory';

function freshPage() {
    const action = addDiagram();
    store.dispatch(action);
    const newId = (action.payload as any).diagramId;
    store.dispatch(selectDiagram(newId));
    return newId;
}

function currentPage() {
    const state = store.getState() as any;
    const id = state.editor.present.selectedDiagramId;
    return { id, page: state.editor.present.diagrams.get(id) };
}

function addShapeAt(x: number, y: number, size = { x: 100, y: 60 }) {
    const id = MathHelper.nextId();
    store.dispatch(addShape(currentPage().id, 'Rectangle', { position: { x, y }, size }, id));
    return id;
}

describe('issue fixes (问题记录回归)', () => {
    it('成组后组落在成员最上层的位置,不盖住上方组件', () => {
        freshPage();

        // z 序(底→顶): A, B, C。框选 A+B 成组。
        const a = addShapeAt(0, 0);
        const b = addShapeAt(10, 10);
        const c = addShapeAt(20, 20);

        store.dispatch(groupItems(currentPage().id, [a, b], MathHelper.nextId()));

        const rootIds = currentPage().page.rootIds.values;
        const groupId = rootIds.find((x: string) => x !== c);

        // 组占据 B 原来的位置(成员最靠上者),C 仍在最顶层。
        expect(rootIds).toEqual([groupId, c]);
    });

    it('分割后 tiles 占据原图的层级槽位', () => {
        freshPage();

        const a = addShapeAt(0, 0);
        const img = addShapeAt(100, 100, { x: 200, y: 100 });
        const b = addShapeAt(400, 0);

        const { id, page } = currentPage();
        const item = page.items.get(img);

        // 从中心下刀 → 2×2 共 4 块。
        store.dispatch(splitImage(id, item, { x: 200, y: 150 }));

        const rootIds = currentPage().page.rootIds.values;

        expect(rootIds[0]).toBe(a);
        expect(rootIds[rootIds.length - 1]).toBe(b);
        expect(rootIds.length).toBe(6); // A + 4 tiles + B

        // tiles 整体落在原图槽位(index 1..4),相对顺序即生成顺序。
        expect(rootIds.slice(1, 5).every((x: string) => x !== a && x !== b)).toBe(true);
    });

    it('粘贴不继承"锁定纵横比"', () => {
        freshPage();

        const a = addShapeAt(0, 0);

        store.dispatch(changeItemsAppearance(currentPage().id, [a], 'LOCKED_ASPECT_RATIO', 1.5, true));

        const state = store.getState() as any;
        const json = JSON.stringify(Serializer.serializeSet(getSelection(state)));

        store.dispatch(pasteItems(currentPage().id, json, 50));

        const page = currentPage().page;
        const pasted = page.items.values.filter((x: any) => x.id !== a);

        expect(pasted.length).toBe(1);
        expect(pasted[0].appearance.get('LOCKED_ASPECT_RATIO') ?? '').toBe('');

        // 源组件的锁不受影响。
        expect(page.items.get(a).appearance.get('LOCKED_ASPECT_RATIO')).toBe(1.5);
    });

    it('切换页面时清掉离开页的选区', () => {
        const page1 = freshPage();
        const a = addShapeAt(0, 0);

        // addShape 会自动选中新形状;显式再选一次确保前置状态。
        store.dispatch(selectItems(page1, [a]));
        expect(currentPage().page.selectedIds.values).toEqual([a]);

        const page2 = freshPage();
        expect(currentPage().id).toBe(page2);

        // 切回 page1:选区应为空,而不是"上次的选框还在"。
        store.dispatch(selectDiagram(page1));
        expect(currentPage().page.selectedIds.values).toEqual([]);
    });

    it('样式记忆:内容键不记,格式键照记', () => {
        const renderer = `TestRenderer_${MathHelper.nextId()}`;

        rememberStyle(renderer, 'TEXT', '用户输入的文本');
        expect(getRememberedStyle(renderer)).toBeUndefined();

        rememberStyle(renderer, 'FONT_SIZE', 20);
        rememberStyle(renderer, 'TEXT', '还是不该记');

        const remembered = getRememberedStyle(renderer);
        expect(remembered).toEqual({ FONT_SIZE: 20 });
    });
});
