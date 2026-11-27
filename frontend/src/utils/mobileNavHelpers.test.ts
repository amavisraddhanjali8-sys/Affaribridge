import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ECOSYSTEM_QUICK_LINKS,
  PRODUCT_QUICK_CATEGORIES,
  resolveDesktopNavActiveKey,
  resolveMobileDockActiveKey,
} from "./mobileNavHelpers.ts";

describe("mobileNavHelpers", () => {
  it("resolves mobile bottom dock active tab across routes cleanly", () => {
    assert.equal(resolveMobileDockActiveKey("/"), "home");
    assert.equal(resolveMobileDockActiveKey("/marketplace"), "products");
    assert.equal(resolveMobileDockActiveKey("/locations/colombo-05"), "products");
    assert.equal(resolveMobileDockActiveKey("/reverse-marketplace"), "products");
    assert.equal(resolveMobileDockActiveKey("/products"), "products");
    assert.equal(resolveMobileDockActiveKey("/products/category/doors"), "products");
    assert.equal(resolveMobileDockActiveKey("/products/12"), "products");
    assert.equal(resolveMobileDockActiveKey("/tools"), "quote");
    assert.equal(resolveMobileDockActiveKey("/request-quote"), "quote");
    assert.equal(resolveMobileDockActiveKey("/OrderCart"), "quote");
    assert.equal(resolveMobileDockActiveKey("/contact"), "contact");
    assert.equal(resolveMobileDockActiveKey("/policies"), "contact");
    assert.equal(resolveMobileDockActiveKey("/workspace"), "profile");
    assert.equal(resolveMobileDockActiveKey("/profile"), "profile");
    assert.equal(resolveMobileDockActiveKey("/profile-login"), "profile");
    assert.equal(resolveMobileDockActiveKey("/blogs"), null);
  });

  it("resolves desktop menu bar active keys and ecosystem quick links", () => {
    assert.equal(resolveDesktopNavActiveKey("/"), "home");
    assert.equal(resolveDesktopNavActiveKey("/marketplace"), "marketplace");
    assert.equal(resolveDesktopNavActiveKey("/locations/colombo-07-haven"), "marketplace");
    assert.equal(resolveDesktopNavActiveKey("/reverse-marketplace"), "reverse");
    assert.equal(resolveDesktopNavActiveKey("/services"), "services");
    assert.equal(resolveDesktopNavActiveKey("/partners"), "services");
    assert.equal(resolveDesktopNavActiveKey("/tools"), "tools");
    assert.equal(resolveDesktopNavActiveKey("/workspace"), "workspace");
    assert.equal(resolveDesktopNavActiveKey("/about"), "about");
    assert.equal(resolveDesktopNavActiveKey("/milestones"), "about");
    assert.equal(resolveDesktopNavActiveKey("/products/category/windows"), "products");
    assert.equal(resolveDesktopNavActiveKey("/blogs"), "blogs");
    assert.equal(resolveDesktopNavActiveKey("/news"), "news");
    assert.equal(resolveDesktopNavActiveKey("/resources"), "resources");
    assert.equal(resolveDesktopNavActiveKey("/projects"), "projects");
    assert.equal(resolveDesktopNavActiveKey("/contact"), "contact");
    assert.equal(resolveDesktopNavActiveKey("/profile"), null);

    assert.ok(ECOSYSTEM_QUICK_LINKS.length >= 5);
    assert.equal(ECOSYSTEM_QUICK_LINKS[0].to, "/services");
    assert.ok(PRODUCT_QUICK_CATEGORIES.length >= 4);
    assert.equal(PRODUCT_QUICK_CATEGORIES[0].to, "/products");
  });
});
