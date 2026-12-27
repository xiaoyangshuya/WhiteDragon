 const css=`
 [data-wd-main],[data-wd-side] {
   background-position:right center!important;background-size:cover!important;
   background-repeat:no-repeat!important;
 }
 [data-wd-main]{background-image:linear-gradient(90deg,var(--wd-film) 0%,var(--wd-film) 48%,var(--wd-thin) 87%),var(--wd-wall)!important}
 [data-wd-side]{background-image:linear-gradient(var(--wd-panel),var(--wd-film)),var(--wd-land)!important;background-position:var(--wd-crop) center!important}
 [data-wd-clear]{background-color:transparent!important}
 [data-wd-main] [data-user-message-bubble]{background:var(--wd-bubble)!important;border-radius:17px!important;box-shadow:inset 0 0 0 1px var(--wd-border)}

 @media screen and (forced-colors:none) {

   /* The thread footer paints a gradient and a solid strip only across the chat column. */
   [data-wd-main] :is(.absolute,.pointer-events-none,[class*="footer-"]):has(> [data-thread-scroll-footer] [data-thread-composer-backdrop] [data-composer-body])::before,
   [data-wd-main] :is(.absolute,.pointer-events-none,[class*="footer-"]):has(> [data-thread-scroll-footer] [data-thread-composer-backdrop] [data-composer-body])::after {
     background:none!important;
   }
   /* Chat action rail. Preserve voice controls and the Codex composer. */
   [data-wd-main] [data-composer-body] .bg-background-composer-action-bar:not([data-codex-composer-root] *,button,[role=button]){
     background-color:transparent!important;
   }
   [data-app-shell-titlebar] {
     background-color:var(--wd-bar)!important;
     box-shadow:inset 0 -1px var(--wd-border);
   }
   [data-app-shell-main-titlebar] {
     background-image:linear-gradient(100deg,var(--wd-sheen),transparent 72%)!important;
     box-shadow:inset 0 -1px var(--wd-border);
   }
   ${composer} {
     background-color:var(--wd-panel)!important;
     background-image:linear-gradient(115deg,var(--wd-sheen),transparent 50%)!important;
     border-radius:18px;
     box-shadow:inset 0 0 0 1px var(--wd-border),0 5px 18px var(--wd-shadow);
   }
   ${composer}:focus-within {
     box-shadow:inset 0 0 0 1px var(--wd-focus),0 0 0 2px var(--wd-sheen),0 6px 20px var(--wd-shadow);
   }
   ${popup} {
     background-color:var(--wd-menu)!important;
     border-radius:14px;
     box-shadow:inset 0 0 0 1px var(--wd-border),0 10px 30px var(--wd-shadow);
   }
   :is([role="menu"],[data-radix-menu-content]) [role="menuitem"]:is(:hover,[data-highlighted]):not([aria-disabled="true"],[data-disabled],[data-variant="destructive"]) {
     background-color:var(--wd-hover)!important;
   }
   [data-wd-side] [data-sidebar-destination]:hover:not([aria-current=page],[data-selected=true]){
     background-color:var(--wd-hover)!important;
   }
 }
 [data-wd-side] [aria-current=page],[data-wd-side] [data-selected=true]{background-color:var(--wd-bubble)!important}
 [data-wd-main] pre{background-color:var(--wd-panel)!important}
@media screen and (forced-colors:none) {
   :is([data-app-navigation-rail],[data-sidebar-navigation-root]){
     --wd-nav-edge:color-mix(in srgb,var(--wd-star) var(--wd-nav-line),transparent);
     --wd-nav-hover:color-mix(in srgb,var(--wd-star) 12%,transparent);
     --wd-nav-fill:color-mix(in srgb,var(--wd-halo) var(--wd-nav-tint),var(--wd-nav-base));
   }
   [data-app-navigation-rail]{
     background-color:color-mix(in srgb,var(--wd-nav-base) 39%,transparent)!important;
     box-shadow:inset -1px 0 var(--wd-nav-edge);
   }
   [data-app-navigation-rail] :is(a,button,[role=button],[data-sidebar-destination]):hover:not([aria-disabled=true],:disabled,[aria-current=page],[data-selected=true]),
   [data-sidebar-navigation-root] :is([data-sidebar-cycle-item],[data-sidebar-destination]):hover:not([aria-disabled=true],:disabled,[aria-current=page],[data-selected=true]){
     background-color:var(--wd-nav-hover)!important;
   }
   [data-app-navigation-rail] :is([aria-current=page],[data-selected=true]){
     background:linear-gradient(145deg,color-mix(in srgb,var(--wd-star) 22%,var(--wd-nav-fill)),var(--wd-nav-fill))!important;
     color:var(--wd-nav-ink)!important;
     box-shadow:inset 0 0 0 1px var(--wd-nav-edge),0 3px 12px var(--wd-nav-hover);
     border-radius:11px;
   }
   [data-sidebar-navigation-root] :is([aria-current=page],[data-selected=true]):not([role=option],[role=menuitem]){
     color:var(--wd-nav-ink)!important;
     background:linear-gradient(100deg,var(--wd-nav-fill),color-mix(in srgb,var(--wd-nav-fill) 68%,transparent))!important;
     box-shadow:inset 3px 0 var(--wd-star),inset 0 0 0 1px var(--wd-nav-edge);
     border-radius:9px;
   }
   :is([data-app-navigation-rail],[data-sidebar-navigation-root]) :is(a,button,[role=button],[data-sidebar-destination]):focus-visible{
     outline:2px solid var(--wd-star);outline-offset:-2px
   }
 }
 @media print { [data-wd-main],[data-wd-side]{background-image:none!important} }
 `;


