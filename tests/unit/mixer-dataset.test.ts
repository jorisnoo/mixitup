import { describe, it, expect, afterAll } from 'vitest';
import mixitup, { Mixer, messages, template } from '../../src/index';
import { Target } from '../../src/target';
import * as dom from '../mock/dom';
import JSONDataset from '../mock/dataset.json';

const dataset = JSONDataset.map(data => new dom.Item(data));

describe('mixitup()', () => {
    it('should throw an error if `load.dataset` does not match pre-rendered targets', () => {
        const emptyContainer = dom.getEmptyContainer();

        expect(() => {
            mixitup(emptyContainer, {
                load: {
                    dataset: dataset
                }
            } as any);
        }).toThrow((messages.errorDatasetPrerenderedMismatch as () => string)());
    });

    it('should throw an error if UID not provided in dataset API mode', () => {
        const container = dom.getContainer();

        expect(() => {
            mixitup(container, {
                load: {
                    dataset: dataset
                }
            } as any);
        }).toThrow((messages.errorConfigDataUidKeyNotSet as () => string)());
    });

    it('should instantiate in dataset API mode when provided with `load.dataset` and a matching container', () => {
        const container = dom.getContainer();
        const targets = Array.from(container.querySelectorAll('.mix'));

        const mixer = mixitup(container, {
            data: {
                uidKey: 'id'
            },
            load: {
                dataset: dataset
            }
        } as any);

        const state = mixer.getState();

        expect(state.activeFilter).toBe(null);
        expect(state.activeSort).toBe(null);
        expect(state.activeDataset).toEqual(dataset);
        expect(state.targets).toEqual(targets);
        expect(state.show).toEqual(targets);
        expect(state.matching).toEqual([]);

        mixer.destroy();
    });
});

describe('mixitup.Mixer', () => {
    it.each([false, true])('keeps pooled rows distinct after removal (queued: %s)', async queued => {
        const container = dom.getEmptyContainer();
        const pool = document.createDocumentFragment();
        const spare = document.createElement('div');
        pool.append(spare);
        const mixer = mixitup(container, {
            data: { uidKey: 'id' },
            debug: { fauxAsync: queued },
            animation: { duration: 1 },
            render: { target: data => {
                const el = (pool.firstElementChild as HTMLElement | null) || document.createElement('div');
                el.className = 'mix';
                el.textContent = String(data.name);
                return el;
            } },
        });
        const alice = { id: 1, name: 'Alice' };
        const bob = { id: 2, name: 'Bob' };
        const start = queued ? mixer.dataset([]) : null;
        const [, state] = await Promise.all([start, mixer.dataset([alice, bob])]);
        expect(state.show[0]).toBe(spare);
        expect(state.show.map(el => el.textContent)).toEqual(['Alice', 'Bob']);
        expect(Array.from(container.children)).toEqual(state.show);

        const remaining = await mixer.dataset([bob]);
        expect(container.children).toHaveLength(1);
        expect(container.firstElementChild).toBe(state.show[1]);
        expect(remaining.show).toEqual([state.show[1]]);
        mixer.destroy();
    });

    it('restores spare rows in order after a failed render and reuses them on retry', async () => {
        const container = dom.getEmptyContainer();
        const original = document.createElement('div');
        original.className = 'mix';
        container.append(original);
        const pool = document.createDocumentFragment();
        const first = document.createElement('div');
        const second = document.createElement('div');
        const tail = document.createTextNode(' ');
        pool.append(first, second, tail);
        const mixer = mixitup(container, {
            load: { dataset: [{ id: 1, name: 'Original' }] },
            data: { uidKey: 'id', dirtyCheck: true },
            render: { target: data => {
                if (data.fail) throw new Error('render failed');
                const el = pool.firstElementChild as HTMLElement;
                el.className = 'mix';
                el.textContent = String(data.name);
                return el;
            } },
        });
        const rows = [{ id: 1, name: 'Alice' }, { id: 2, name: 'Bob' }];
        expect(() => mixer.dataset([...rows, { id: 3, fail: true }])).toThrow('render failed');
        expect(container.firstElementChild).toBe(original);
        expect(pool.firstChild).toBe(first);
        expect(first.nextSibling).toBe(second);
        expect(second.nextSibling).toBe(tail);

        const state = await mixer.dataset(rows);
        expect(state.show[0]).toBe(first);
        expect(state.show[1]).toBe(second);
        expect(state.show.map(el => el.textContent)).toEqual(['Alice', 'Bob']);
        expect(Array.from(container.children)).toEqual(state.show);
        mixer.destroy();
    });

    it('leaves an existing row in a detached grid when the renderer returns it again', async () => {
        const container = dom.getEmptyContainer();
        const row = document.createElement('div');
        row.className = 'mix';
        container.append(row);
        const mixer = mixitup(container, {
            load: { dataset: [{ id: 1 }] },
            data: { uidKey: 'id', dirtyCheck: true },
            render: { target: () => row },
        });

        await mixer.dataset([{ id: 1, changed: true }]);
        expect(container.firstElementChild).toBe(row);
        mixer.destroy();
    });

    it.each([
        ['a duplicate ID', { id: 2 }, /UIDs must be unique/],
        ['a missing ID', {}, /UID key/],
        ['a renderer error', { id: 3, fail: true }, /render failed/],
        ['empty markup', { id: 3, empty: true }, /must return an element/],
    ] as const)('discards new items after %s so a retry renders the corrected data', async (_, bad, error) => {
        const container = dom.getEmptyContainer();
        const mixer = mixitup(container, {
            data: { uidKey: 'id' },
            render: { target: data => {
                if (data.fail) throw new Error('render failed');
                return data.empty ? '' : `<div class="mix">${data.label}</div>`;
            } },
        });
        const first = { id: 1, label: 'first' };
        const initial = await mixer.dataset([first]);
        expect(() => mixer.dataset([first, { id: 2, label: 'stale' }, bad])).toThrow(error);
        expect(Array.from(container.children)).toEqual(initial.targets);
        const state = await mixer.dataset([first, { id: 2, label: 'corrected' }]);
        expect(state.show.map(el => el.textContent)).toEqual(['first', 'corrected']);
        expect(Array.from(container.children)).toEqual(state.show);
        expect(mixer.isMixing()).toBe(false);
        mixer.destroy();
    });

    it('keeps existing nodes and their data intact when a later render fails', async () => {
        const container = dom.getEmptyContainer();
        const mixer = mixitup(container, {
            data: { uidKey: 'id', dirtyCheck: true },
            render: { target: data => {
                if (data.fail) throw new Error('render failed');
                return `<div class="mix">${data.label}</div>`;
            } },
        });
        const original = { id: 1, label: 'original' };
        const inserted = { id: 2, label: 'new' };
        const changed = { id: 1, label: 'changed' };
        const [node] = (await mixer.dataset([original])).show;
        expect(() => mixer.dataset([inserted, changed, { id: 3, fail: true }])).toThrow('render failed');
        expect(container.firstElementChild).toBe(node);
        expect(container.children).toHaveLength(1);
        expect(mixer.getState().activeDataset).toEqual([original]);
        const state = await mixer.dataset([inserted, changed]);
        expect(state.show.map(el => el.textContent)).toEqual(['new', 'changed']);
        expect(Array.from(container.children)).toEqual(state.show);
        mixer.destroy();
    });

    it('supports reserved property names as dataset identifiers without mistaking them for duplicates', async () => {
        const mixer = mixitup(dom.getEmptyContainer(), {
            data: { uidKey: 'id' },
            render: { target: data => `<div class="mix">${data.id}</div>` },
        });
        const data = [{ id: 'constructor' }, { id: 'toString' }];
        const state = await mixer.dataset(data);
        expect(state.show.map(el => el.textContent)).toEqual(['constructor', 'toString']);
        await mixer.dataset([]);
        expect((await mixer.dataset(data)).show).toEqual(state.show);
        expect(() => mixer.dataset([data[0], data[0]])).toThrow(/duplicate|two or more/i);
        mixer.destroy();
    });

    it('refreshes using the active dataset and preserves record identity across external removals and moves', async () => {
        const container = dom.getContainer();
        const mixer = mixitup(container, {
            data: { uidKey: 'id' },
            load: { dataset: JSONDataset },
        });
        const active = JSONDataset.slice(1, 5);
        const { targets } = await mixer.dataset(active);
        mixer.forceRefresh();
        expect(mixer.getState().activeDataset).toEqual(active);
        targets[1].remove();
        container.prepend(targets[3]);
        mixer.forceRefresh();
        const refreshed = mixer.getState();
        expect(refreshed.targets).toEqual([targets[3], targets[0], targets[2]]);
        expect(refreshed.activeDataset).toEqual([active[3], active[0], active[2]]);
        expect((await mixer.dataset(active)).show).toEqual(targets);
        mixer.destroy();
    });

    describe('#insertDatasetFrag()', () => {
        it('should insert a large batch in place without exceeding the argument limit', () => {
            const mixer = new Mixer();
            const container = dom.getEmptyContainer();
            const first = new Target();
            const last = new Target();
            const nextEl = document.createElement('div');
            const insertedTargets = Array.from({ length: 150000 }, () => new Target());
            const firstInserted = insertedTargets[0];
            const lastInserted = insertedTargets[insertedTargets.length - 1];

            container.append(document.createElement('div'), nextEl);
            mixer.dom.parent = container;
            mixer.targets = [first, last];

            const originalTargets = mixer.targets;

            mixer['insertDatasetFrag'](document.createDocumentFragment(), nextEl, insertedTargets);

            expect(mixer.targets).toBe(originalTargets);
            expect(mixer.targets).toHaveLength(150002);
            expect(mixer.targets[0]).toBe(first);
            expect(mixer.targets[1]).toBe(firstInserted);
            expect(mixer.targets[150000]).toBe(lastInserted);
            expect(mixer.targets[150001]).toBe(last);
            expect(insertedTargets).toHaveLength(0);
        });
    });

    describe('#dataset()', () => {
        const container = dom.getContainer();
        const workingDataset = dataset.slice();
        const config = {
            data: {
                uidKey: 'id',
                dirtyCheck: true
            },
            render: {
                target: template(dom.ITEM_TEMPLATE)
            },
            load: {
                dataset: dataset
            }
        };

        const mixer = mixitup(container, config as any);

        const startTotalWhitespace = dom.getTotalWhitespace(container.outerHTML);

        afterAll(() => mixer.destroy());

        it('should throw an error if an item is added to the dataset, without a render function defined', () => {
            const newDataset = dataset.slice();
            const container = dom.getContainer();
            const erMixer = mixitup(container, {
                data: {
                    uidKey: 'id'
                },
                load: {
                    dataset: dataset
                }
            } as any);

            newDataset.push(new dom.Item({
                id: 99,
                categories: ['d']
            }));

            expect(() => {
                erMixer.dataset(newDataset);
            }).toThrow((messages.errorDatasetRendererNotSet as () => string)());
        });

        it('should throw an error if an item is added to the dataset without a valid UID', () => {
            const newDataset = dataset.slice();
            const container = dom.getContainer();

            const erMixer = mixitup(container, config as any);

            newDataset.push(new dom.Item({
                categories: ['d']
            }));

            expect(() => {
                erMixer.dataset(newDataset);
            }).toThrow((messages.errorDatasetInvalidUidKey as (data: any) => string)({
                uidKey: 'id'
            }));
        });

        it('should throw an error if an item with a duplicate UID is added to the dataset', () => {
            const newDataset = dataset.slice();
            const container = dom.getContainer();

            const erMixer = mixitup(container, config as any);

            newDataset.push(new dom.Item({
                id: 'target-1',
                categories: ['d']
            }));

            expect(() => {
                erMixer.dataset(newDataset);
            }).toThrow((messages.errorDatasetDuplicateUid as (data: any) => string)({
                uid: 'target-1'
            }));
        });

        it('should insert a target when a new item is added to end of the dataset', async () => {
            workingDataset.push(new dom.Item({
                id: 7,
                categories: ['d']
            }));

            const state = await mixer.dataset(workingDataset);
            expect(state.totalShow).toBe(7);
            expect(state.show[6].id).toBe('7');
            expect(state.show[6].matches('.category-d')).toBeTruthy();
        });

        it('should insert a target when a new item is added to the start of the dataset', async () => {
            workingDataset.unshift(new dom.Item({
                id: 0,
                categories: ['d']
            }));

            const state = await mixer.dataset(workingDataset);
            expect(state.totalShow).toBe(8);
            expect(state.show[0].id).toBe('0');
            expect(state.show[0].matches('.category-d')).toBeTruthy();
        });

        it('should insert a target when a new item is added at an arbitrary point in the dataset', async () => {
            workingDataset.splice(3, 0, new dom.Item({
                id: 999,
                categories: ['d']
            }));

            const state = await mixer.dataset(workingDataset);
            expect(state.totalShow).toBe(9);
            expect(state.show[3].id).toBe('999');
            expect(state.show[3].matches('.category-d')).toBeTruthy();
        });

        it('should remove a target when an item is removed from the end of the dataset', async () => {
            workingDataset.pop();

            const state = await mixer.dataset(workingDataset);
            expect(state.totalShow).toBe(8);
            expect(state.show[7].id).not.toBe('7');
        });

        it('should remove a target when an item is removed from the start of the dataset', async () => {
            workingDataset.shift();

            const state = await mixer.dataset(workingDataset);
            expect(state.totalShow).toBe(7);
            expect(state.show[0].id).not.toBe('0');
        });

        it('should remove a target when an item is removed from an arbitrary point in the dataset', async () => {
            const removed = workingDataset.splice(2, 1);

            expect(removed[0].id).toBe(999);

            const state = await mixer.dataset(workingDataset);
            expect(state.totalShow).toBe(6);
            expect(state.show[2].id).not.toBe('999');
        });

        it('should sort targets when the dataset is sorted', async () => {
            workingDataset.reverse();

            const ids = workingDataset.map((item) => item.id.toString());

            const state = await mixer.dataset(workingDataset);
            const elIds = state.show.map((el: Element) => el.id);

            expect(state.totalShow).toBe(6);
            expect(elIds).toEqual(ids);
        });

        it('should rerender targets if their data changes and dirtyChecking is enabled', async () => {
            workingDataset[0] = new dom.Item(Object.assign({}, workingDataset[0]));
            workingDataset[0].categories.push('z');

            const state = await mixer.dataset(workingDataset);
            expect(state.show[0].matches('.category-z')).toBeTruthy();
        });

        it('should not insert excessive whitespace after DOM manipulations', () => {
            const endTotalWhitespace = dom.getTotalWhitespace(container.outerHTML);
            expect(endTotalWhitespace).toBeLessThanOrEqual(startTotalWhitespace + 1);
        });

        it('should accept a callback function which is invoked after dataset change', async () => {
            workingDataset.reverse();

            const ids = workingDataset.map((item) => item.id.toString());

            const state = await new Promise<any>(resolve => mixer.dataset(workingDataset, resolve));
            const elIds = state.show.map((el: Element) => el.id);

            expect(state.totalShow).toBe(6);
            expect(elIds).toEqual(ids);
        });

        it('should accept a boolean allowing toggling off of animation', async () => {
            workingDataset.reverse();

            const ids = workingDataset.map((item) => item.id.toString());

            const state = await mixer.dataset(workingDataset, false);
            const elIds = state.show.map((el: Element) => el.id);

            expect(state.totalShow).toBe(6);
            expect(elIds).toEqual(ids);
        });

        it('should re-render targets reflective of template changes when `forceRender` is called', () => {
            let firstTarget = mixer.getState().show[0];

            expect(firstTarget.outerHTML).toBe('<div id="target-6" class="mix category-a category-c category-z" data-ref="mix" data-category="a c z" data-published="20151020" data-views="95"></div>');

            mixer.configure({
                render: {
                    target: template(dom.ITEM_TEMPLATE_ALT)
                }
            } as any);

            mixer.forceRender();

            firstTarget = mixer.getState().show[0];

            expect(firstTarget.outerHTML).toBe('<div id="target-6"></div>');
        });
    });
});
