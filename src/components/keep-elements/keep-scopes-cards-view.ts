/* ========================================================================== *
 * Copyright (C) 2023, 2026 HCL America Inc.                                  *
 * All rights reserved.                                                       *
 * Licensed under Apache 2 License.                                           *
 * ========================================================================== */

import { html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { KeepElement } from './keep-element';
import { StoreController } from '../../store/StoreController';
import { appIconUri, loadAppIcons } from '../../services/app-icons';
import './keep-default-card';
import './keep-zero-results';

/** Which scope the user asked to open. Same contract as `keep-scopes-default-view`. */
export interface KeepScopeOpenDetail {
  scope: unknown;
}

/**
 * The "card" view of the scopes list: one `keep-default-card` per database.
 *
 * Child properties are set with **property** bindings (`.title=`, `.icon=`, …) rather than
 * attributes. That is what `createComponent` did on the React side, and it matters for `title`
 * in particular: as an attribute it would also raise the browser's native tooltip.
 */
@customElement('keep-scopes-cards-view')
export default class ScopesCardsView extends KeepElement {
  static styles = css`
    /* was SchemasMainContainer */
    :host {
      display: flex;
      flex-direction: column;
    }

    /* was ExtraFlex, with no utility override here so it keeps its own 20px gap. ExtraFlex's
       .child rules are dropped - nothing here carries that class. */
    .cards {
      display: flex;
      flex-wrap: wrap;
      gap: 20px;
    }

    /*
     * were the medium-font, mb-30, mt-5 and color-text-primary utilities. No stylesheet in the
     * tree defines medium-font, so only the other three had any effect.
     *
     * The colour is the custom property, not the #000 the utility sets in light mode: that
     * utility has a dark-mode override, and it is a light-DOM descendant selector that cannot
     * reach into this shadow root. Copying the literal made the heading black on a near-black
     * background in dark mode. The property is mode-aware and inherits across the boundary.
     */
    .heading {
      margin-top: 5px;
      margin-bottom: 30px;
      color: var(--text-color-primary);
    }
  `;

  @property({ attribute: false }) accessor databases: unknown[] = [];

  /**
   * #772 put the 219 KB icon map behind a dynamic import, so the URIs are not available on the
   * first render and the cards show their own skeleton until they are.
   *
   * The React version used `useAppIcons()`, a `useSyncExternalStore` over the service's
   * subscriber set. A one-shot await is equivalent here and needs no subscription: the store
   * transitions exactly once, from empty to loaded, and never changes again. `loadAppIcons` is
   * idempotent and concurrent callers share the one `import()`.
   */
  connectedCallback(): void {
    super.connectedCallback();
    void loadAppIcons().then(() => this.requestUpdate());
  }

  private readonly databaseState = new StoreController(this, (state) => state.databases);

  /**
   * Whether the schema a scope points at exists in the schema list the server returned.
   *
   * Until that list has been pulled nothing can be judged, so every scope is given the benefit
   * of the doubt rather than flashing red while the schemas load.
   */
  private schemaExists(scope: any): boolean {
    const { databasePull, availableDatabases } = this.databaseState.value;
    if (!databasePull) return true;
    return (availableDatabases ?? []).some(
      (db) => db.nsfpath === scope.nsfPath && (db.apinames ?? []).includes(scope.schemaName),
    );
  }

  /** Tooltip for the dot: says why it is red when the scope's schema is missing. */
  private statusLabel(scope: any): string {
    const reasons: string[] = [];
    if (!scope.isActive) reasons.push('Inactive');
    if (!this.schemaExists(scope)) reasons.push(`Schema ${scope.schemaName} not found`);
    return reasons.length > 0 ? reasons.join('. ') : 'Active';
  }

  private openScope(scope: unknown) {
    this.emit<KeepScopeOpenDetail>('scope-open', { scope });
  }

  render() {
    const databases = this.databases ?? [];
    return html`
      <span class="heading">HCL Domino REST API Databases Scope</span>
      <div class="cards">
        ${databases.length > 0
          ? (databases as any[]).map(
              (database: any) => html`
                <keep-default-card
                  .status=${database.isActive && this.schemaExists(database)}
                  .statusLabel=${this.statusLabel(database)}
                  .icon=${appIconUri(database.iconName)}
                  .title=${database.apiName}
                  .subtitle=${`${database.schemaName} (${database.nsfPath})`}
                  .acl=${database.maximumAccessLevel ? database.maximumAccessLevel : '*Editor'}
                  .description=${database.description}
                  .delete=${false}
                  @click=${() => this.openScope(database)}
                ></keep-default-card>
              `,
            )
          : html`
              <keep-zero-results
                mainLabel=" Sorry, No result found"
                secondaryLabel="What you search was unfortunately not found or doesn't exist."
              ></keep-zero-results>
            `}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'keep-scopes-cards-view': ScopesCardsView;
  }
}
