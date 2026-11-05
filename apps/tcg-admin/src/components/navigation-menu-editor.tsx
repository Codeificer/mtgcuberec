"use client";

import { useState } from "react";
import { DEFAULT_TCG_NAVIGATION_MENUS } from "@repo/tcg-config";
import type {
  TcgNavigationGroup,
  TcgNavigationItem,
  TcgNavigationMenu,
} from "@repo/tcg-config";

const PATH_OPTIONS = [
  "/",
  "/games",
  "/discover",
  "/cards",
  "/cards/advanced",
  "/deck-builder",
  "/recommendations",
  "/articles",
  "/community",
  "/shopping-list",
  "/shop",
  "/shop/mass-entry",
  "/shop/sellers",
  "/gift-cards",
  "/sell",
  "/sell/guide",
  "/sell/inventory",
  "/sell/listings",
  "/sell/orders",
  "/sell/analytics",
  "/sell/coupons",
  "/help",
  "/contact",
  "/{game}",
  "/{game}/cards",
  "/{game}/cards/advanced",
  "/{game}/deck-builder",
  "/{game}/recommendations",
  "/{game}/articles",
  "/{game}/shopping-list",
  "/{game}/shop",
  "/{game}/shop/mass-entry",
];

const GAME_OPTIONS = [
  ["magic-the-gathering", "Magic: The Gathering"],
  ["pokemon-tcg", "Pokémon TCG"],
  ["one-piece-card-game", "One Piece Card Game"],
  ["dragon-ball-super", "Dragon Ball Super"],
  ["lorcana", "Disney Lorcana"],
  ["star-wars-unlimited", "Star Wars: Unlimited"],
] as const;

function id(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function move<T>(values: T[], index: number, direction: -1 | 1) {
  const destination = index + direction;
  if (destination < 0 || destination >= values.length) return values;
  const next = [...values];
  [next[index], next[destination]] = [next[destination], next[index]];
  return next;
}

function insertAfter<T>(values: T[], index: number, value: T) {
  return [...values.slice(0, index + 1), value, ...values.slice(index + 1)];
}

function cloneMenus(menus: readonly TcgNavigationMenu[]): TcgNavigationMenu[] {
  return menus.map((menu) => ({
    ...menu,
    gameSlugs: [...menu.gameSlugs],
    groups: menu.groups.map((group) => ({
      ...group,
      items: group.items.map(cloneItem),
    })),
  }));
}

function cloneItem(item: TcgNavigationItem): TcgNavigationItem {
  return { ...item, children: item.children.map(cloneItem) };
}

function duplicateItem(item: TcgNavigationItem): TcgNavigationItem {
  return {
    ...cloneItem(item),
    id: id("item"),
    label: item.label ? `${item.label} copy` : item.label,
  };
}

function newItem(kind: TcgNavigationItem["kind"] = "link"): TcgNavigationItem {
  return {
    id: id("item"),
    kind,
    label:
      kind === "divider"
        ? ""
        : kind === "text"
          ? "Helpful context"
          : kind === "button"
            ? "Open tool"
            : "Home",
    href: kind === "link" || kind === "button" ? "/" : "",
    description: "",
    children: [],
  };
}

function newGroup(
  kind: TcgNavigationGroup["kind"] = "links",
): TcgNavigationGroup {
  return {
    id: id("section"),
    kind,
    title:
      kind === "actions"
        ? "Quick actions"
        : kind === "promo"
          ? "Featured"
          : "Quick links",
    description: "",
    href: kind === "promo" ? "/" : "",
    ctaLabel: kind === "promo" ? "Learn more" : "",
    imageUrl: "",
    items:
      kind === "promo" ? [] : [newItem(kind === "actions" ? "button" : "link")],
  };
}

function newMenu(): TcgNavigationMenu {
  return {
    id: id("menu"),
    label: "Custom menu",
    href: "",
    scope: "game",
    gameSlugs: [],
    groups: [newGroup()],
  };
}

function PathInput({
  value,
  onChange,
  required = false,
  placeholder = "/{game}/cards",
}: {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <input
      value={value}
      required={required}
      list="tcg-navigation-paths"
      maxLength={240}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function RowActions({
  index,
  count,
  onMove,
  onDuplicate,
  onRemove,
}: {
  index: number;
  count: number;
  onMove: (direction: -1 | 1) => void;
  onDuplicate?: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="menu-editor__row-actions">
      <button
        type="button"
        onClick={() => onMove(-1)}
        disabled={index === 0}
        aria-label="Move up"
      >
        ↑
      </button>
      <button
        type="button"
        onClick={() => onMove(1)}
        disabled={index === count - 1}
        aria-label="Move down"
      >
        ↓
      </button>
      {onDuplicate && (
        <button type="button" onClick={onDuplicate}>
          Duplicate
        </button>
      )}
      <button type="button" onClick={onRemove} className="menu-editor__remove">
        Remove
      </button>
    </div>
  );
}

function ItemEditor({
  item,
  index,
  count,
  depth,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
}: {
  item: TcgNavigationItem;
  index: number;
  count: number;
  depth: number;
  onChange: (item: TcgNavigationItem) => void;
  onMove: (direction: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const update = <K extends keyof TcgNavigationItem>(
    key: K,
    value: TcgNavigationItem[K],
  ) => onChange({ ...item, [key]: value });
  return (
    <div className={`menu-editor__item menu-editor__item--depth-${depth}`}>
      <div className="menu-editor__item-header">
        <strong>{depth ? "Nested item" : "Item"}</strong>
        <RowActions
          index={index}
          count={count}
          onMove={onMove}
          onDuplicate={onDuplicate}
          onRemove={onRemove}
        />
      </div>
      <div className="menu-editor__fields menu-editor__fields--item">
        <label>
          Type
          <select
            value={item.kind}
            onChange={(event) => {
              const kind = event.target.value as TcgNavigationItem["kind"];
              onChange({
                ...item,
                kind,
                label: kind === "divider" ? "" : item.label || "New item",
                href:
                  kind === "link" || kind === "button" ? item.href || "/" : "",
                children: kind === "divider" ? [] : item.children,
              });
            }}
          >
            <option value="link">Link</option>
            <option value="button">Button</option>
            <option value="text">Text</option>
            <option value="divider">Divider</option>
          </select>
        </label>
        {item.kind !== "divider" && (
          <label>
            Label
            <input
              value={item.label}
              maxLength={80}
              onChange={(event) => update("label", event.target.value)}
            />
          </label>
        )}
        {(item.kind === "link" || item.kind === "button") && (
          <label>
            Internal path
            <PathInput
              value={item.href}
              required
              onChange={(value) => update("href", value)}
            />
          </label>
        )}
        {item.kind !== "divider" && (
          <label>
            Description
            <input
              value={item.description}
              maxLength={180}
              onChange={(event) => update("description", event.target.value)}
            />
          </label>
        )}
      </div>
      {item.children.length > 0 && (
        <div className="menu-editor__children">
          {item.children.map((child, childIndex) => (
            <ItemEditor
              key={child.id}
              item={child}
              index={childIndex}
              count={item.children.length}
              depth={depth + 1}
              onChange={(next) =>
                update(
                  "children",
                  item.children.map((value, position) =>
                    position === childIndex ? next : value,
                  ),
                )
              }
              onMove={(direction) =>
                update("children", move(item.children, childIndex, direction))
              }
              onDuplicate={() =>
                update(
                  "children",
                  insertAfter(item.children, childIndex, duplicateItem(child)),
                )
              }
              onRemove={() =>
                update(
                  "children",
                  item.children.filter(
                    (_, position) => position !== childIndex,
                  ),
                )
              }
            />
          ))}
        </div>
      )}
      {depth < 2 && item.kind !== "divider" && item.children.length < 8 && (
        <div className="menu-editor__add-row menu-editor__add-row--nested">
          <span>Add nested:</span>
          <button
            type="button"
            onClick={() =>
              update("children", [...item.children, newItem("link")])
            }
          >
            Link
          </button>
          <button
            type="button"
            onClick={() =>
              update("children", [...item.children, newItem("text")])
            }
          >
            Text
          </button>
          <button
            type="button"
            onClick={() =>
              update("children", [...item.children, newItem("divider")])
            }
          >
            Divider
          </button>
        </div>
      )}
    </div>
  );
}

function GroupEditor({
  group,
  index,
  count,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
}: {
  group: TcgNavigationGroup;
  index: number;
  count: number;
  onChange: (group: TcgNavigationGroup) => void;
  onMove: (direction: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const update = <K extends keyof TcgNavigationGroup>(
    key: K,
    value: TcgNavigationGroup[K],
  ) => onChange({ ...group, [key]: value });
  return (
    <section className="menu-editor__section">
      <div className="menu-editor__section-header">
        <div>
          <span>Section {index + 1}</span>
          <strong>{group.title || "Untitled section"}</strong>
        </div>
        <RowActions
          index={index}
          count={count}
          onMove={onMove}
          onDuplicate={onDuplicate}
          onRemove={onRemove}
        />
      </div>
      <div className="menu-editor__fields">
        <label>
          Section type
          <select
            value={group.kind}
            onChange={(event) => {
              const kind = event.target.value as TcgNavigationGroup["kind"];
              onChange({
                ...group,
                kind,
                href: kind === "promo" ? group.href || "/" : group.href,
                ctaLabel:
                  kind === "promo"
                    ? group.ctaLabel || "Learn more"
                    : group.ctaLabel,
              });
            }}
          >
            <option value="links">Link list</option>
            <option value="actions">Action buttons</option>
            <option value="promo">Promotional callout</option>
          </select>
        </label>
        <label>
          Heading
          <input
            value={group.title}
            maxLength={80}
            onChange={(event) => update("title", event.target.value)}
          />
        </label>
        <label>
          Description
          <input
            value={group.description}
            maxLength={180}
            onChange={(event) => update("description", event.target.value)}
          />
        </label>
        <label>
          {group.kind === "promo" ? "CTA path" : "Optional heading path"}
          <PathInput
            value={group.href}
            required={group.kind === "promo"}
            onChange={(value) => update("href", value)}
          />
        </label>
        {group.kind === "promo" && (
          <>
            <label>
              CTA label
              <input
                value={group.ctaLabel}
                maxLength={60}
                onChange={(event) => update("ctaLabel", event.target.value)}
              />
            </label>
            <label>
              Optional image path
              <input
                value={group.imageUrl}
                maxLength={240}
                placeholder="/images/navigation/promo.webp"
                onChange={(event) => update("imageUrl", event.target.value)}
              />
            </label>
          </>
        )}
      </div>
      {group.kind !== "promo" && (
        <div className="menu-editor__items">
          {group.items.map((item, itemIndex) => (
            <ItemEditor
              key={item.id}
              item={item}
              index={itemIndex}
              count={group.items.length}
              depth={0}
              onChange={(next) =>
                update(
                  "items",
                  group.items.map((value, position) =>
                    position === itemIndex ? next : value,
                  ),
                )
              }
              onMove={(direction) =>
                update("items", move(group.items, itemIndex, direction))
              }
              onDuplicate={() =>
                update(
                  "items",
                  insertAfter(group.items, itemIndex, duplicateItem(item)),
                )
              }
              onRemove={() =>
                update(
                  "items",
                  group.items.filter((_, position) => position !== itemIndex),
                )
              }
            />
          ))}
          {group.items.length < 12 && (
            <div className="menu-editor__add-row">
              <span>Add item:</span>
              <button
                type="button"
                onClick={() =>
                  update("items", [...group.items, newItem("link")])
                }
              >
                Link
              </button>
              <button
                type="button"
                onClick={() =>
                  update("items", [...group.items, newItem("button")])
                }
              >
                Button
              </button>
              <button
                type="button"
                onClick={() =>
                  update("items", [...group.items, newItem("text")])
                }
              >
                Text
              </button>
              <button
                type="button"
                onClick={() =>
                  update("items", [...group.items, newItem("divider")])
                }
              >
                Divider
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function NavigationMenuEditor({
  initialMenus,
}: {
  initialMenus: TcgNavigationMenu[];
}) {
  const [menus, setMenus] = useState<TcgNavigationMenu[]>(initialMenus);
  const updateMenu = (index: number, menu: TcgNavigationMenu) =>
    setMenus((values) =>
      values.map((value, position) => (position === index ? menu : value)),
    );
  const sectionCount = menus.reduce(
    (total, menu) => total + menu.groups.length,
    0,
  );
  const itemCount = menus.reduce(
    (total, menu) =>
      total +
      menu.groups.reduce(
        (groupTotal, group) => groupTotal + group.items.length,
        0,
      ),
    0,
  );

  function loadRecommendedMenus() {
    if (
      menus.length > 0 &&
      !window.confirm(
        "Replace the menu editor with the reviewed TCGRec menu set? Changes are not published until you save.",
      )
    )
      return;
    setMenus(cloneMenus(DEFAULT_TCG_NAVIGATION_MENUS));
  }

  return (
    <section
      className="menu-editor"
      aria-labelledby="navigation-editor-heading"
    >
      <input
        type="hidden"
        name="navigationMenus"
        value={JSON.stringify(menus)}
      />
      <datalist id="tcg-navigation-paths">
        {PATH_OPTIONS.map((path) => (
          <option key={path} value={path} />
        ))}
      </datalist>
      <div className="menu-editor__intro">
        <div>
          <p className="eyebrow">Primary navigation</p>
          <h2 id="navigation-editor-heading">Mega menus</h2>
          <p>
            Build multi-column menus from real TCGRec destinations. Use{" "}
            <code>{"{game}"}</code> in paths to preserve the selected game;
            route suggestions appear as you type.
          </p>
        </div>
        <div className="menu-editor__intro-actions">
          <button
            type="button"
            className="button button--secondary"
            onClick={loadRecommendedMenus}
          >
            Load recommended set
          </button>
          {menus.length < 8 && (
            <button
              type="button"
              className="button"
              onClick={() => setMenus((values) => [...values, newMenu()])}
            >
              Add custom menu
            </button>
          )}
        </div>
      </div>
      <div className="menu-editor__summary" aria-live="polite">
        <strong>{menus.length}</strong> menus <span>·</span>{" "}
        <strong>{sectionCount}</strong> sections <span>·</span>{" "}
        <strong>{itemCount}</strong> top-level items
      </div>
      <div className="menu-editor__menus">
        {menus.map((menu, menuIndex) => {
          const update = <K extends keyof TcgNavigationMenu>(
            key: K,
            value: TcgNavigationMenu[K],
          ) => updateMenu(menuIndex, { ...menu, [key]: value });
          return (
            <article className="menu-editor__menu" key={menu.id}>
              <div className="menu-editor__menu-header">
                <div>
                  <span>Menu {menuIndex + 1}</span>
                  <h3>{menu.label || "Untitled menu"}</h3>
                </div>
                <RowActions
                  index={menuIndex}
                  count={menus.length}
                  onMove={(direction) =>
                    setMenus((values) => move(values, menuIndex, direction))
                  }
                  onDuplicate={
                    menus.length < 8
                      ? () =>
                          setMenus((values) =>
                            insertAfter(values, menuIndex, {
                              ...cloneMenus([menu])[0],
                              id: id("menu"),
                              label: `${menu.label} copy`,
                            }),
                          )
                      : undefined
                  }
                  onRemove={() =>
                    setMenus((values) =>
                      values.filter((_, position) => position !== menuIndex),
                    )
                  }
                />
              </div>
              <div className="menu-editor__fields">
                <label>
                  Menu label
                  <input
                    value={menu.label}
                    maxLength={60}
                    onChange={(event) => update("label", event.target.value)}
                  />
                </label>
                <label>
                  Optional “View all” path
                  <PathInput
                    value={menu.href}
                    onChange={(value) => update("href", value)}
                  />
                </label>
                <label>
                  Visibility
                  <select
                    value={menu.scope}
                    onChange={(event) =>
                      update(
                        "scope",
                        event.target.value as TcgNavigationMenu["scope"],
                      )
                    }
                  >
                    <option value="game">When a game is selected</option>
                    <option value="neutral">When no game is selected</option>
                    <option value="always">Always</option>
                  </select>
                </label>
                {menu.scope === "game" && (
                  <fieldset className="menu-editor__games">
                    <legend>Limit to specific games</legend>
                    <small>
                      Leave every option unchecked to show this menu for all
                      games.
                    </small>
                    <div>
                      {GAME_OPTIONS.map(([slug, label]) => (
                        <label key={slug}>
                          <input
                            type="checkbox"
                            checked={menu.gameSlugs.includes(slug)}
                            onChange={(event) =>
                              update(
                                "gameSlugs",
                                event.target.checked
                                  ? [...menu.gameSlugs, slug]
                                  : menu.gameSlugs.filter(
                                      (value) => value !== slug,
                                    ),
                              )
                            }
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
              </div>
              <div className="menu-editor__sections">
                {menu.groups.map((group, groupIndex) => (
                  <GroupEditor
                    key={group.id}
                    group={group}
                    index={groupIndex}
                    count={menu.groups.length}
                    onChange={(next) =>
                      update(
                        "groups",
                        menu.groups.map((value, position) =>
                          position === groupIndex ? next : value,
                        ),
                      )
                    }
                    onMove={(direction) =>
                      update("groups", move(menu.groups, groupIndex, direction))
                    }
                    onDuplicate={() =>
                      update(
                        "groups",
                        insertAfter(menu.groups, groupIndex, {
                          ...group,
                          id: id("section"),
                          title: `${group.title} copy`,
                          items: group.items.map(cloneItem),
                        }),
                      )
                    }
                    onRemove={() =>
                      update(
                        "groups",
                        menu.groups.filter(
                          (_, position) => position !== groupIndex,
                        ),
                      )
                    }
                  />
                ))}
                {menu.groups.length < 8 && (
                  <div className="menu-editor__add-row menu-editor__add-row--section">
                    <span>Add section:</span>
                    <button
                      type="button"
                      onClick={() =>
                        update("groups", [...menu.groups, newGroup("links")])
                      }
                    >
                      Link list
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        update("groups", [...menu.groups, newGroup("actions")])
                      }
                    >
                      Action buttons
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        update("groups", [...menu.groups, newGroup("promo")])
                      }
                    >
                      Promotional callout
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
        {menus.length === 0 && (
          <div className="empty-state">
            <p>
              No configured mega menus. The public site will use its compact
              fallback navigation.
            </p>
            <button
              type="button"
              className="button"
              onClick={loadRecommendedMenus}
            >
              Start with recommended menus
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
