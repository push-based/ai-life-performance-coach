import { TestBed } from '@angular/core/testing';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { initAngularTestEnv, provideTestBase } from '../testing/test-env.js';
import { ToastStore } from './toast.store.js';

describe('ToastStore', () => {
  beforeAll(() => {
    initAngularTestEnv();
  });

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [...provideTestBase(), ToastStore],
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  it('shows a toast and auto-dismisses after the timeout', () => {
    const store = TestBed.inject(ToastStore);
    expect(store.toast()).toBeNull();

    store.show('Bolded', 'bold', 1000);
    expect(store.toast()).toEqual({ text: 'Bolded', kind: 'bold' });

    vi.advanceTimersByTime(999);
    expect(store.toast()).toEqual({ text: 'Bolded', kind: 'bold' });

    vi.advanceTimersByTime(1);
    expect(store.toast()).toBeNull();
  });

  it('resets the timer on rapid show calls and supports manual dismiss', () => {
    const store = TestBed.inject(ToastStore);
    store.show('First', 'bold', 1000);
    vi.advanceTimersByTime(800);
    store.show('Second', 'done', 1000);

    vi.advanceTimersByTime(500);
    expect(store.toast()).toEqual({ text: 'Second', kind: 'done' });

    store.dismiss();
    expect(store.toast()).toBeNull();
  });

  it('clears pending timers on destroy', () => {
    const store = TestBed.inject(ToastStore);
    store.show('Pending', 'warn', 2000);
    TestBed.resetTestingModule();
    vi.advanceTimersByTime(3000);
    expect(store.toast()).toEqual({ text: 'Pending', kind: 'warn' });
  });
});
