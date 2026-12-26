import { render, screen } from '@testing-library/react';
import { userEvent } from 'storybook/test';
import { describe, expect, it } from 'vitest';
import { App } from '@/App';

describe('App global keyboard shortcuts and selection state', () => {
  it('toggles rail collapse via global L shortcut and preserves focus when inside the rail', async () => {
    render(<App />);

    const helm = screen.getByRole('treeitem', { name: 'Great helm, outer layer, head' });
    helm.focus();

    await userEvent.keyboard('l');
    const expandBtn = screen.getByRole('button', { name: 'Expand equipment list' });
    expect(
      screen.getByRole('complementary', { name: 'Equipment navigation (collapsed)' }),
    ).toBeInTheDocument();
    expect(expandBtn).toHaveFocus();

    await userEvent.keyboard('L');
    expect(
      screen.getByRole('complementary', { name: 'Equipment navigation' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collapse equipment list' })).toHaveFocus();
  });

  it('does not steal focus when toggling global L shortcut from outside the rail', async () => {
    render(
      <div>
        <button type="button">Canvas control</button>
        <App />
      </div>,
    );

    const outsideButton = screen.getByRole('button', { name: 'Canvas control' });
    outsideButton.focus();

    await userEvent.keyboard('l');
    expect(
      screen.getByRole('complementary', { name: 'Equipment navigation (collapsed)' }),
    ).toBeInTheDocument();
    expect(outsideButton).toHaveFocus();
  });

  it('focuses search via global / shortcut when expanded and expands + focuses when collapsed', async () => {
    render(<App />);

    await userEvent.keyboard('/');
    expect(screen.getByRole('searchbox', { name: 'Search equipment' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    await userEvent.keyboard('l');
    expect(
      screen.getByRole('complementary', { name: 'Equipment navigation (collapsed)' }),
    ).toBeInTheDocument();

    await userEvent.keyboard('/');
    expect(
      screen.getByRole('complementary', { name: 'Equipment navigation' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search equipment' })).toHaveFocus();
  });

  it('ignores single-key global shortcuts inside search input, contenteditable, and modal dialogs', async () => {
    render(
      <div>
        <div
          role="textbox"
          contentEditable="true"
          tabIndex={0}
          aria-label="Editable note"
        />
        <div role="dialog" aria-label="Help modal">
          <button type="button">Dialog action</button>
        </div>
        <App />
      </div>,
    );

    const searchbox = screen.getByRole('searchbox', { name: 'Search equipment' });
    await userEvent.click(searchbox);
    await userEvent.keyboard('l/');
    expect(searchbox).toHaveValue('l/');
    expect(
      screen.getByRole('complementary', { name: 'Equipment navigation' }),
    ).toBeInTheDocument();

    await userEvent.clear(searchbox);

    const editable = screen.getByLabelText('Editable note');
    editable.focus();
    await userEvent.keyboard('l');
    expect(
      screen.getByRole('complementary', { name: 'Equipment navigation' }),
    ).toBeInTheDocument();

    const dialogButton = screen.getByRole('button', { name: 'Dialog action' });
    dialogButton.focus();
    await userEvent.keyboard('l/');
    expect(
      screen.getByRole('complementary', { name: 'Equipment navigation' }),
    ).toBeInTheDocument();
    expect(dialogButton).toHaveFocus();
  });

  it('keeps an already-selected piece selected when re-selected via search Enter or row click and clears on Escape', async () => {
    render(<App />);

    const gambeson = screen.getByRole('treeitem', {
      name: 'Gambeson, inner layer, torso',
    });
    await userEvent.click(gambeson);
    expect(gambeson).toHaveAttribute('aria-selected', 'true');

    await userEvent.click(gambeson);
    expect(gambeson).toHaveAttribute('aria-selected', 'true');

    const searchbox = screen.getByRole('searchbox', { name: 'Search equipment' });
    await userEvent.type(searchbox, 'aketon{Enter}');

    const matchedGambeson = screen.getByRole('treeitem', {
      name: 'Gambeson, inner layer, torso, matches aketon',
    });
    expect(matchedGambeson).toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard('{Escape}');
    expect(searchbox).toHaveValue('');
    await userEvent.keyboard('{Escape}');
    expect(searchbox).not.toHaveFocus();

    const restoredGambeson = screen.getByRole('treeitem', {
      name: 'Gambeson, inner layer, torso',
    });
    expect(restoredGambeson).toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard('{Escape}');
    expect(restoredGambeson).toHaveAttribute('aria-selected', 'false');
  });
});
