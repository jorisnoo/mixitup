import { describe, expect, it, vi } from 'vitest';
import mixitup from '../../src/index';

function setup(fauxAsync = false) {
    const container = document.createElement('div');
    container.innerHTML = [3, 1, 4, 2].map((n, i) =>
        `<div class="mix" id="t${i + 1}" data-n="${n}"></div>`
    ).join(' ');
    const onMixEnd = vi.fn();
    const mixer = mixitup(container, {
        callbacks: { onMixEnd },
        debug: { fauxAsync },
        animation: { duration: 1 },
    });

    return { container, mixer, onMixEnd };
}

const ids = (elements: ArrayLike<Element>) => Array.from(elements, el => el.id);
const item = '<div class="mix" id="t5" data-n="0"></div>';

describe('target edits while sorted', () => {
    it('keeps the original order of surviving targets', async () => {
        const { container, mixer } = setup();
        await mixer.sort('n:asc');
        const removed = await mixer.remove('#t1');
        expect(removed.activeSort?.sortString).toBe('n:asc');
        expect(ids(removed.targets)).toEqual(['t2', 't4', 't3']);

        const restored = await mixer.sort('default:asc');
        expect(ids(restored.targets)).toEqual(['t2', 't3', 't4']);
        expect(ids(container.children)).toEqual(ids(restored.targets));
        mixer.destroy();
    });

    it('appends at the end of both orders', async () => {
        const { container, mixer } = setup();
        await mixer.sort('n:asc');
        const appended = await mixer.append(item);
        expect(appended.activeSort?.sortString).toBe('n:asc');
        expect(ids(appended.targets)).toEqual(['t2', 't4', 't1', 't3', 't5']);

        const restored = await mixer.sort('default:asc');
        expect(ids(restored.targets)).toEqual(['t1', 't2', 't3', 't4', 't5']);
        expect(ids(container.children)).toEqual(ids(restored.targets));
        mixer.destroy();
    });

    it('keeps queued appends in call order when restoring the default sort', async () => {
        const { container, mixer } = setup(true);
        await Promise.all([
            mixer.sort('n:asc'),
            mixer.append(item),
            mixer.append(item.replace('t5', 't6')),
        ]);
        expect(ids(container.children)).toEqual(['t2', 't4', 't1', 't3', 't5', 't6']);

        await mixer.sort('default:asc');
        expect(ids(container.children)).toEqual(['t1', 't2', 't3', 't4', 't5', 't6']);
        mixer.destroy();
    });

    it('keeps both orders intact when an append conflicts and is retried', async () => {
        const { container, mixer } = setup();
        await mixer.sort('n:asc');
        const added = document.createElement('div');
        added.className = 'mix';
        added.id = 't5';
        expect(() => mixer.append([added, container.children[0]])).toThrow();

        const retried = await mixer.append(added);
        expect(ids(retried.targets)).toEqual(['t2', 't4', 't1', 't3', 't5']);
        const restored = await mixer.sort('default:asc');
        expect(ids(restored.targets)).toEqual(['t1', 't2', 't3', 't4', 't5']);
        mixer.destroy();
    });

    it('respects indices and reference elements in both orders', async () => {
        const { container, mixer } = setup();
        await mixer.sort('n:asc');
        await mixer.insert(item, 1);
        const ref = container.querySelector('#t4')!;
        await mixer.insertBefore(item.replace('t5', 't6'), ref);
        await mixer.insertAfter(item.replace('t5', 't7'), ref);
        expect(ids(container.children)).toEqual(['t2', 't5', 't6', 't4', 't7', 't1', 't3']);

        await mixer.sort('default:asc');
        expect(ids(container.children)).toEqual(['t1', 't5', 't2', 't3', 't6', 't4', 't7']);
        mixer.destroy();
    });

    it('does not restore a removed target on refresh after a combined sort and removal', async () => {
        const { container, mixer } = setup();
        await mixer.multimix({ sort: 'n:asc', remove: container.children[0] });
        mixer.forceRefresh();
        await mixer.sort('default:asc');
        expect(ids(container.children)).toEqual(['t2', 't3', 't4']);
        mixer.destroy();
    });
});

describe('removal totals', () => {
    it.each([
        { filter: '', remove: '#t1', show: ['t2', 't3', 't4'], hide: [] },
        { filter: '#t1, #t2', remove: '#t1', show: ['t2'], hide: ['t3', 't4'] },
        { filter: '#t1, #t2', remove: '#t3', show: ['t1', 't2'], hide: ['t4'] },
        { filter: '#t1, #t2', remove: '#t1, #t3', show: ['t2'], hide: ['t4'] },
        { filter: '', remove: '.mix', show: [], hide: [] },
    ])('reports the remaining lists after removing $remove with filter "$filter"', async ({ filter, remove, show, hide }) => {
        const { container, mixer, onMixEnd } = setup();
        if (filter) await mixer.filter(filter);
        onMixEnd.mockClear();

        const result = await mixer.remove(remove);
        expect(onMixEnd).toHaveBeenCalledTimes(1);
        for (const state of [result, onMixEnd.mock.calls[0][0], mixer.getState()]) {
            expect(ids(state.targets)).toEqual(ids(container.children));
            expect(ids(state.show)).toEqual(show);
            expect(ids(state.matching)).toEqual(show);
            expect(ids(state.hide)).toEqual(hide);
            expect(state).toMatchObject({
                totalTargets: show.length + hide.length,
                totalShow: show.length,
                totalMatching: show.length,
                totalHide: hide.length,
            });
        }
        mixer.destroy();
    });
});
