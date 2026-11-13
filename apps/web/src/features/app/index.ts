import * as stylex from "@stylexjs/stylex";
import type { Document, Html, HtmlBuilder } from "foldkit/html";

import { Message } from "../../client/app/message.js";
import type { AppMessage } from "../../client/app/message.js";
import type { AppModel } from "../../client/app/model.js";
import { styles } from "./app.stylex.js";
import { shortcuts, siteCopy } from "./copy.js";
import type { Shortcut } from "./copy.js";

const className = (style: stylex.StyleXStyles) =>
  stylex.props(style).className ?? "";

const shortcutRow = (row: Shortcut, h: HtmlBuilder<AppMessage>): Html =>
  h.tr(
    [h.Key(row.keys)],
    [
      h.th(
        [h.Scope("row"), h.Class(className(styles.tableCell))],
        [row.action]
      ),
      h.td(
        [h.Class(className(styles.tableCell))],
        [h.kbd([h.Class(className(styles.key))], [row.keys])]
      ),
    ]
  );

const shortcutTable = (uploaded: boolean, h: HtmlBuilder<AppMessage>): Html => {
  const rows = shortcuts.filter((row) => row.uploaded === uploaded);

  return h.table(
    [h.Class(className(styles.table))],
    [
      h.thead(
        [],
        [
          h.tr(
            [],
            [
              h.th(
                [h.Scope("col"), h.Class(className(styles.tableCell))],
                [siteCopy.tableHeading]
              ),
              h.th(
                [h.Scope("col"), h.Class(className(styles.tableCell))],
                [siteCopy.tableShortcut]
              ),
            ]
          ),
        ]
      ),
      h.tbody(
        [],
        rows.map((row) => shortcutRow(row, h))
      ),
    ]
  );
};

const nav = (model: AppModel, h: HtmlBuilder<AppMessage>): Html =>
  h.nav(
    [
      h.Class(
        stylex.props(
          styles.nav,
          model.menuOpen ? styles.navOpen : styles.navClosed
        ).className ?? ""
      ),
      h.AriaLabel(siteCopy.navLabel),
    ],
    [
      h.ul(
        [h.Class(className(styles.navList))],
        ["#shortcuts", "#local"].map((href) =>
          h.li(
            [h.Key(href)],
            [
              h.a(
                [h.Href(href), h.Class(className(styles.navLink))],
                [
                  href === "#shortcuts"
                    ? siteCopy.uploadGroup
                    : siteCopy.localGroup,
                ]
              ),
            ]
          )
        )
      ),
    ]
  );

const header = (model: AppModel, h: HtmlBuilder<AppMessage>): Html =>
  h.header(
    [h.Class(className(styles.header))],
    [
      h.span(
        [h.Class(className(styles.brand))],
        [h.span([h.Class(className(styles.brandDot))]), siteCopy.brand]
      ),
      h.button(
        [
          h.Type("button"),
          h.AriaExpanded(model.menuOpen),
          h.AriaLabel(siteCopy.menuLabel),
          h.Class(className(styles.menuButton)),
          h.OnClick(Message.ToggledMenu()),
        ],
        [siteCopy.menuLabel]
      ),
      nav(model, h),
    ]
  );

const hero = (h: HtmlBuilder<AppMessage>): Html =>
  h.section(
    [h.Class(className(styles.hero))],
    [
      h.h1([h.Class(className(styles.heroHeading))], [siteCopy.heroHeading]),
      h.p([h.Class(className(styles.heroIntro))], [siteCopy.heroIntro]),
    ]
  );

const shortcutSection = (
  id: string,
  group: string,
  uploaded: boolean,
  h: HtmlBuilder<AppMessage>
): Html =>
  h.section(
    [h.Id(id), h.AriaLabelledBy(`${id}-heading`)],
    [
      h.p(
        [h.Id(`${id}-heading`), h.Class(className(styles.groupHeading))],
        [group]
      ),
      shortcutTable(uploaded, h),
    ]
  );

export const view = (
  model: AppModel,
  h: HtmlBuilder<AppMessage>
): Document => ({
  body: h.div(
    [h.Class(className(styles.page))],
    [
      h.a(
        [h.Href("#shortcuts"), h.Class(className(styles.skipLink))],
        [siteCopy.skipToContent]
      ),
      header(model, h),
      h.main(
        [],
        [
          hero(h),
          h.section(
            [h.AriaLabelledBy("shortcuts-heading")],
            [
              h.h2(
                [
                  h.Id("shortcuts-heading"),
                  h.Class(className(styles.sectionHeading)),
                ],
                [siteCopy.shortcutsHeading]
              ),
              h.p(
                [h.Class(className(styles.sectionIntro))],
                [siteCopy.shortcutsIntro]
              ),
              shortcutSection("shortcuts", siteCopy.uploadGroup, true, h),
              shortcutSection("local", siteCopy.localGroup, false, h),
            ]
          ),
        ]
      ),
      h.footer([h.Class(className(styles.footer))], [siteCopy.footer]),
    ]
  ),
  title: `${siteCopy.brand}: screenshots and recordings`,
});
