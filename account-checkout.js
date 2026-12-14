(() => {
  "use strict";

  const config = window.RESTAURANT_APP_CONFIG || {};
  const apiUrl = String(config.orderApiUrl || "").replace(/\/+$/, "");
  const publishableKey = String(config.supabasePublishableKey || config.supabaseAnonKey || "").trim();
  const accountModal = document.getElementById("accountModal");
  const checkoutModal = document.getElementById("checkoutModal");
  const accountButton = document.getElementById("accountBtn");
  const authView = document.getElementById("authView");
  const profileView = document.getElementById("profileView");
  const authForm = document.getElementById("authForm");
  const checkoutForm = document.getElementById("checkoutForm");
  const authMessage = document.getElementById("authMessage");
  const checkoutMessage = document.getElementById("checkoutMessage");
  const placeOrderButton = document.getElementById("placeOrderBtn");

  let accountClient = null;
  let accountUser = null;
  let accountMode = "signin";
  let pendingCheckout = false;
  let accountRecoveryMode = false;
  let ordersRequest = 0;

  function message(node, text, isError) {
    if (!node) return;
    node.textContent = text || "";
    node.classList.toggle("show", Boolean(text));
    node.classList.toggle("error", Boolean(text && isError));
  }

  function escapeText(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }


  const THEME_STORAGE_KEY = "saffronStoneTheme";
  let activeProfileTab = "details";

  function storedTheme() {
    try {
      const value = localStorage.getItem(THEME_STORAGE_KEY);
      return ["light", "dark", "system"].includes(value) ? value : "system";
    } catch { return "system"; }
  }

  function applyTheme(theme) {
    const preference = ["light", "dark", "system"].includes(theme) ? theme : "system";
    let effective = preference;
    if (preference === "system") {
      effective = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    document.documentElement.dataset.theme = effective;
    try { localStorage.setItem(THEME_STORAGE_KEY, preference); } catch {}
  }

  applyTheme(storedTheme());
  if (window.matchMedia) {
    const themeQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const syncSystemTheme = () => { if (storedTheme() === "system") applyTheme("system"); };
    if (themeQuery.addEventListener) themeQuery.addEventListener("change", syncSystemTheme);
    else if (themeQuery.addListener) themeQuery.addListener(syncSystemTheme);
  }

  function normalizeAddresses(addresses) {
    const clean = (Array.isArray(addresses) ? addresses : []).map((item, index) => ({
      id: String(item && item.id || "address-" + (index + 1)),
      label: String(item && item.label || "Saved address").trim().slice(0, 30) || "Saved address",
      address: String(item && item.address || "").trim(),
      isDefault: Boolean(item && item.isDefault)
    })).filter(item => item.address);
    if (clean.length && !clean.some(item => item.isDefault)) clean[0].isDefault = true;
    const defaultIndex = clean.findIndex(item => item.isDefault);
    return clean.map((item, index) => ({ ...item, isDefault: index === defaultIndex }));
  }

  function readSavedAddresses(meta) {
    if (Array.isArray(meta && meta.addresses)) return normalizeAddresses(meta.addresses);
    const legacyAddress = String(meta && meta.address || "").trim();
    return legacyAddress ? [{ id: "legacy-address", label: "Home", address: legacyAddress, isDefault: true }] : [];
  }

  function setProfileTab(tab) {
    const valid = ["details", "addresses", "preferences", "orders", "security"];
    activeProfileTab = valid.includes(tab) ? tab : "details";
    document.querySelectorAll("[data-profile-tab]").forEach(button => {
      const active = button.dataset.profileTab === activeProfileTab;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll("[data-profile-panel]").forEach(panel => {
      panel.hidden = panel.dataset.profilePanel !== activeProfileTab;
    });
  }

  function renderSavedAddresses(meta) {
    const host = document.getElementById("savedAddresses");
    if (!host) return;
    const addresses = readSavedAddresses(meta || {});
    if (!addresses.length) {
      host.innerHTML = '<div class="account-empty">No saved addresses yet. Add your home or work address below.</div>';
      return;
    }
    host.innerHTML = addresses.map(item =>
      '<article class="saved-address"><div class="saved-address-top"><strong>' + escapeText(item.label) + '</strong>' +
      (item.isDefault ? '<span class="saved-address-default">Default address</span>' : '') + '</div><p>' + escapeText(item.address) +
      '</p><div class="saved-address-actions">' +
      (item.isDefault ? '' : '<button type="button" data-address-default="' + escapeText(item.id) + '">Make default</button>') +
      '<button type="button" data-address-remove="' + escapeText(item.id) + '">Remove</button></div></article>'
    ).join("");
  }

  async function persistAddresses(addresses, confirmation) {
    const clean = normalizeAddresses(addresses);
    const primary = clean.find(item => item.isDefault);
    const meta = accountUser.user_metadata || {};
    const { data, error } = await accountClient.auth.updateUser({
      data: { ...meta, addresses: clean, address: primary ? primary.address : "" }
    });
    if (error) throw error;
    accountUser = data.user || accountUser;
    accountRender();
    setProfileTab("addresses");
    message(authMessage, confirmation, false);
  }

  function mergeDeliveryAddress(meta, address) {
    const cleanAddress = String(address || "").trim();
    const entries = readSavedAddresses(meta || {});
    const existingIndex = entries.findIndex(item => item.address.toLowerCase() === cleanAddress.toLowerCase());
    if (existingIndex >= 0) {
      return normalizeAddresses(entries.map((item, index) => ({ ...item, isDefault: index === existingIndex })));
    }
    return normalizeAddresses([
      ...entries.map(item => ({ ...item, isDefault: false })),
      { id: "address-" + Date.now().toString(36), label: "Delivery", address: cleanAddress, isDefault: true }
    ]);
  }

  function authRedirectUrl() {
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    return url.origin + url.pathname;
  }

  function authCallbackParams() {
    const hash = new URLSearchParams(String(window.location.hash || "").replace(/^#/, ""));
    const query = new URLSearchParams(window.location.search);
    return {
      type: hash.get("type") || query.get("type") || "",
      errorCode: hash.get("error_code") || query.get("error_code") || ""
    };
  }

  function cleanAuthCallbackUrl() {
    if (window.location.hash || window.location.search) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }

  function showResendConfirmation(show) {
    const button = document.getElementById("resendConfirmation");
    if (button) button.hidden = !show;
  }

  const initialAuthCallback = authCallbackParams();

  const publishableKey = String(config.supabasePublishableKey || config.supabaseAnonKey || "").trim();

  function configured() {
    return Boolean(window.supabase && typeof window.supabase.createClient === "function" &&
      config.supabaseUrl && publishableKey);
  }

  if (configured()) {
    accountClient = window.supabase.createClient(config.supabaseUrl, publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  }

  function accountOpen() {
    accountModal.classList.add("open");
    accountModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    if (!accountClient) {
      authView.hidden = false;
      profileView.hidden = true;
      message(authMessage, "Connect the Supabase project URL and public anon key in config.js to enable secure customer accounts.", true);
      return;
    }
    message(authMessage, "");
    accountRender();
  }

  function accountClose() {
    accountModal.classList.remove("open");
    accountModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = checkoutModal.classList.contains("open") ? "hidden" : "";
  }

  function updateAccountButton() {
    if (!accountButton) return;
    if (!accountUser) {
      accountButton.textContent = "Sign in";
      return;
    }
    const name = String(accountUser.user_metadata?.full_name || accountUser.email || "Account").trim().split(/\s+/)[0];
    accountButton.textContent = "Hi, " + name;
  }

  function setAuthMode(mode) {
    accountMode = mode === "signup" ? "signup" : "signin";
    const signup = accountMode === "signup";
    document.getElementById("signupFields").hidden = !signup;
    document.getElementById("authName").required = signup;
    document.getElementById("authPhone").required = signup;
    document.getElementById("authPassword").autocomplete = signup ? "new-password" : "current-password";
    document.getElementById("accountTitle").textContent = signup ? "Create your account" : "Welcome back";
    document.getElementById("accountSubtitle").textContent = signup
      ? "Join us to save your delivery details and keep every order in one place."
      : "Sign in for saved addresses, easier ordering and your order history.";
    document.getElementById("authSubmit").textContent = signup ? "Create account" : "Sign in";
    document.getElementById("signInTab").classList.toggle("active", !signup);
    document.getElementById("signUpTab").classList.toggle("active", signup);
    document.getElementById("forgotPassword").hidden = signup;
    document.getElementById("authModeToggle").textContent = signup
      ? "Already have an account? Sign in"
      : "New here? Create an account";
    showResendConfirmation(false);
    message(authMessage, "");
  }

  function accountRender() {
    const signedIn = Boolean(accountUser);
    const recoveryView = document.getElementById("recoveryView");
    if (recoveryView) recoveryView.hidden = !accountRecoveryMode;
    authView.hidden = signedIn || accountRecoveryMode;
    profileView.hidden = !signedIn || accountRecoveryMode;
    if (signedIn) {
      const meta = accountUser.user_metadata || {};
      const preferences = meta.preferences || {};
      const displayName = String(meta.full_name || accountUser.email || "Your profile").trim();
      document.getElementById("accountTitle").textContent = "Your account";
      document.getElementById("accountSubtitle").textContent = "Manage your profile, addresses and preferences.";
      document.getElementById("profileAvatar").textContent = (displayName.charAt(0) || "S").toUpperCase();
      document.getElementById("profileDisplayName").textContent = displayName;
      document.getElementById("profileEmailLabel").textContent = accountUser.email || "";
      document.getElementById("profileName").value = meta.full_name || "";
      document.getElementById("profilePhone").value = meta.phone || "";
      document.getElementById("profileEmail").value = accountUser.email || "";
      document.getElementById("securityEmail").textContent = accountUser.email || "";
      renderSavedAddresses(meta);
      document.getElementById("themePreference").value = preferences.theme || storedTheme();
      document.getElementById("orderUpdates").checked = preferences.orderUpdates !== false;
      document.getElementById("specialOffers").checked = Boolean(preferences.specialOffers);
      applyTheme(preferences.theme || storedTheme());
      setProfileTab(activeProfileTab);
      accountLoadOrders();
    } else {
      setAuthMode(accountMode);
    }
    updateAccountButton();
  }

  async function accountSetUser(user) {
    const changed = (accountUser && accountUser.id) !== (user && user.id);
    accountUser = user || null;
    if (accountUser) showResendConfirmation(false);
    updateAccountButton();
    if (accountModal.classList.contains("open")) accountRender();
    if (accountUser && pendingCheckout) {
      pendingCheckout = false;
      accountClose();
      openCheckout();
    } else if (accountUser && changed) {
      accountLoadOrders();
    }
  }

  if (accountClient) {
    const authCallback = initialAuthCallback;
    let confirmationHandled = false;

    const handleSignupConfirmation = () => {
      if (confirmationHandled) return;
      confirmationHandled = true;
      accountOpen();
      setAuthMode("signin");
      showResendConfirmation(false);
      message(authMessage, "Your email is confirmed. Welcome to Saffron & Stone!", false);
      cleanAuthCallbackUrl();
    };

    const handleConfirmationError = () => {
      if (confirmationHandled) return;
      confirmationHandled = true;
      accountOpen();
      setAuthMode("signin");
      showResendConfirmation(true);
      message(authMessage, "That confirmation link has expired or has already been used. Request a fresh link below.", true);
      cleanAuthCallbackUrl();
    };

    accountClient.auth.getSession().then(({ data, error }) => {
      if (error) console.warn("Could not restore customer session:", error.message);
      const session = data?.session || null;
      accountSetUser(session?.user || null);
      if (authCallback.errorCode) {
        handleConfirmationError();
      } else if (authCallback.type === "signup" && session?.user) {
        handleSignupConfirmation();
      }
    }).catch(error => console.warn("Customer session restore failed:", error));

    accountClient.auth.onAuthStateChange((event, session) => {
      accountSetUser(session?.user || null);
      if (event === "PASSWORD_RECOVERY") {
        accountRecoveryMode = true;
        accountOpen();
        document.getElementById("recoveryPassword").focus();
      } else if (event === "SIGNED_IN" && authCallback.type === "signup" && session?.user) {
        handleSignupConfirmation();
      }
    });
  } else {
    updateAccountButton();
  }

  async function accountLoadOrders() {
    const list = document.getElementById("accountOrders");
    if (!list || !accountClient || !accountUser || !apiUrl || config.ordersApiEnabled !== true) {
      if (list) list.innerHTML = '<div class="account-empty">Your profile is ready. Order history will appear here once the secure order service is configured.</div>';
      return;
    }
    const requestId = ++ordersRequest;
    list.innerHTML = '<div class="account-empty">Loading your orders…</div>';
    try {
      const { data } = await accountClient.auth.getSession();
      const token = data?.session?.access_token;
      if (!token) throw new Error("Please sign in again to view your orders.");
      const response = await fetch(apiUrl, {
        headers: { "apikey": publishableKey, "Authorization": "Bearer " + token, "Accept": "application/json" },
        cache: "no-store"
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Your orders could not be loaded.");
      if (requestId !== ordersRequest) return;
      const orders = Array.isArray(payload.orders) ? payload.orders : [];
      if (!orders.length) {
        list.innerHTML = '<div class="account-empty">No orders yet. Your first favourite is waiting in the menu.</div>';
        return;
      }
      list.innerHTML = orders.map(order => {
        const orderItems = Array.isArray(order.order_items) ? order.order_items : [];
        const summary = orderItems.map(item => Number(item.quantity) + " × " + item.item_name).join(", ");
        const date = order.created_at ? new Date(order.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "";
        const status = String(order.order_status || "received").replace(/_/g, " ");
        const payment = order.payment_method === "cod"
          ? "Cash on delivery"
          : "Online payment not collected";
        return '<article class="account-order"><div class="account-order-top"><div><strong>Order #' +
          escapeText(String(order.id).slice(-8).toUpperCase()) + '</strong><small>' + escapeText(date) +
          '</small></div><span class="order-status">' + escapeText(status) + '</span></div><div class="account-order-items">' +
          escapeText(summary || "Order details") + '</div><div class="account-order-bottom"><span>' +
          escapeText(payment) + '</span><strong>' + rupee(Number(order.total) || 0) + '</strong></div></article>';
      }).join("");
    } catch (error) {
      if (requestId === ordersRequest) list.innerHTML = '<div class="account-empty">' + escapeText(error.message || "Your orders could not be loaded.") + '</div>';
    }
  }

  async function accountApiFetch(body, method) {
    const { data, error } = await accountClient.auth.getSession();
    if (error || !data?.session?.access_token) throw new Error("Your session has expired. Please sign in again.");
    const response = await fetch(apiUrl, {
      method: method || "POST",
      headers: {
        "apikey": publishableKey,
        "Authorization": "Bearer " + data.session.access_token,
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store"
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "The restaurant service could not complete your request.");
    return payload;
  }

  function updateCheckoutSummary() {
    const rows = Object.entries(cart).map(([id, quantity]) => {
      const dish = getDishById(id);
      return dish ? { dish, quantity: Number(quantity) || 0 } : null;
    }).filter(row => row && row.quantity > 0);
    const subtotal = rows.reduce((sum, row) => sum + row.dish.price * row.quantity, 0);
    const delivery = rows.length ? (subtotal >= 799 ? 0 : 35) : 0;
    document.getElementById("checkoutSubtotal").textContent = rupee(subtotal);
    document.getElementById("checkoutDelivery").textContent = delivery ? rupee(delivery) : rows.length ? "FREE" : "₹0";
    document.getElementById("checkoutTotal").textContent = rupee(subtotal + delivery);
  }

  function selectPaymentMethod(method) {
    const selectedMethod = method === "cod" ? "cod" : "online_ui";
    document.getElementById("paymentMethod").value = selectedMethod;
    document.querySelectorAll("[data-payment-method]").forEach(option => {
      const selected = option.dataset.paymentMethod === selectedMethod;
      option.classList.toggle("active", selected);
      option.setAttribute("aria-pressed", String(selected));
    });
    document.getElementById("paymentNote").textContent = selectedMethod === "cod"
      ? "Cash on delivery selected. Pay the delivery partner when your order arrives."
      : "Payment options are shown for the checkout experience. Online transactions are not enabled, and no money is collected on this website. The restaurant will contact you to arrange payment.";
  }

  function openCheckout() {
    if (!accountUser) {
      pendingCheckout = true;
      accountOpen();
      message(authMessage, "Sign in or create an account to continue to checkout.", false);
      return;
    }
    const meta = accountUser.user_metadata || {};
    document.getElementById("checkoutName").value = meta.full_name || "";
    document.getElementById("checkoutPhone").value = meta.phone || "";
    document.getElementById("checkoutAddress").value = meta.address || "";
    selectPaymentMethod(document.getElementById("paymentMethod").value);
    updateCheckoutSummary();
    message(checkoutMessage, "");
    checkoutModal.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeCheckout() {
    checkoutModal.classList.remove("open");
    document.body.style.overflow = accountModal.classList.contains("open") ? "hidden" : "";
  }

  function finishOrder(messageText) {
    cart = {};
    saveStoredCart();
    updateCart();
    checkoutForm.reset();
    selectPaymentMethod("online_ui");
    closeCheckout();
    back.classList.remove("open");
    toast(messageText);
    if (accountUser) accountLoadOrders();
  }

  accountButton?.addEventListener("click", accountOpen);
  document.getElementById("closeAccount").addEventListener("click", accountClose);
  accountModal.addEventListener("click", event => {
    if (event.target === accountModal) accountClose();
  });

  document.getElementById("signInTab").addEventListener("click", () => setAuthMode("signin"));
  document.getElementById("signUpTab").addEventListener("click", () => setAuthMode("signup"));
  document.getElementById("authModeToggle").addEventListener("click", () => setAuthMode(accountMode === "signup" ? "signin" : "signup"));

  authForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!accountClient) {
      message(authMessage, "Add your Supabase project URL and public anon key to config.js first.", true);
      return;
    }
    const submit = document.getElementById("authSubmit");
    const email = document.getElementById("authEmail").value.trim();
    const password = document.getElementById("authPassword").value;
    submit.disabled = true;
    submit.textContent = accountMode === "signup" ? "Creating account…" : "Signing in…";
    message(authMessage, "");
    try {
      if (accountMode === "signup") {
        const name = document.getElementById("authName").value.trim();
        const phone = document.getElementById("authPhone").value.trim();
        const { data, error } = await accountClient.auth.signUp({
          email, password,
          options: {
            emailRedirectTo: authRedirectUrl(),
            data: { full_name: name, phone: phone, address: "" }
          }
        });
        if (error) throw error;
        if (data.session?.user) {
          await accountSetUser(data.session.user);
          message(authMessage, "Your account is ready. Welcome to Saffron & Stone!", false);
        } else {
          setAuthMode("signin");
          showResendConfirmation(true);
          message(authMessage, "A confirmation request was accepted. Check Inbox, Spam and Promotions before trying again.", false);
        }
      } else {
        const { data, error } = await accountClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await accountSetUser(data.user);
        showResendConfirmation(false);
        message(authMessage, "Welcome back. Your Saffron & Stone account is ready.", false);
      }
    } catch (error) {
      const code = String(error && error.code || "");
      const detail = String(error && error.message || "");
      if (code === "email_not_confirmed" || /email not confirmed/i.test(detail)) {
        setAuthMode("signin");
        showResendConfirmation(true);
        message(authMessage, "Your email is not confirmed yet. Open the latest confirmation email or send a fresh link below.", true);
      } else if (code === "user_already_exists" || /already registered|already exists/i.test(detail)) {
        setAuthMode("signin");
        showResendConfirmation(true);
        message(authMessage, "An account already exists for this email. Sign in or resend its confirmation email.", true);
      } else if (code === "invalid_credentials" || /invalid login credentials/i.test(detail)) {
        message(authMessage, "Your email may already be confirmed, but the password did not match. Try Forgot password to reset it.", true);
      } else if (/password should be at least 6/i.test(detail)) {
        message(authMessage, "Choose a password with at least 8 characters, then try again.", true);
      } else {
        message(authMessage, detail || "We could not complete sign-in. Please try again.", true);
      }
    } finally {
      submit.disabled = false;
      submit.textContent = accountMode === "signup" ? "Create account" : "Sign in";
    }
  });

  document.getElementById("resendConfirmation").addEventListener("click", async event => {
    if (!accountClient) {
      message(authMessage, "Customer accounts are not connected yet.", true);
      return;
    }
    const email = document.getElementById("authEmail").value.trim();
    if (!email) {
      message(authMessage, "Enter your email address first, then resend the confirmation.", true);
      document.getElementById("authEmail").focus();
      return;
    }
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = "Sending confirmation…";
    try {
      const { error } = await accountClient.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: authRedirectUrl() }
      });
      if (error) throw error;
      message(authMessage, "Supabase accepted the request. Check Inbox, Spam and Promotions. The default email service is rate-limited and may not deliver every request.", false);
    } catch (error) {
      message(authMessage, error.message || "We could not resend the confirmation email. Please try again shortly.", true);
    } finally {
      button.disabled = false;
      button.textContent = "Resend confirmation email";
    }
  });

  document.getElementById("forgotPassword").addEventListener("click", async () => {
    if (!accountClient) {
      message(authMessage, "Connect Supabase in config.js before using password recovery.", true);
      return;
    }
    const email = document.getElementById("authEmail").value.trim();
    if (!email) {
      message(authMessage, "Enter your email address first, then choose Forgot password.", true);
      return;
    }
    try {
      const { error } = await accountClient.auth.resetPasswordForEmail(email, {
        redirectTo: authRedirectUrl()
      });
      if (error) throw error;
      message(authMessage, "Password reset instructions have been sent to your email.", false);
    } catch (error) {
      message(authMessage, error.message || "Password reset could not be sent.", true);
    }
  });

  document.querySelectorAll("[data-profile-tab]").forEach(button => {
    button.addEventListener("click", () => setProfileTab(button.dataset.profileTab));
  });

  document.getElementById("profileForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (!accountClient || !accountUser) return;
    const button = event.submitter;
    if (button) button.disabled = true;
    try {
      const meta = accountUser.user_metadata || {};
      const { data, error } = await accountClient.auth.updateUser({
        data: {
          ...meta,
          full_name: document.getElementById("profileName").value.trim(),
          phone: document.getElementById("profilePhone").value.trim()
        }
      });
      if (error) throw error;
      accountUser = data.user || accountUser;
      accountRender();
      setProfileTab("details");
      message(authMessage, "Your profile has been saved.", false);
    } catch (error) {
      message(authMessage, error.message || "Your profile could not be saved.", true);
    } finally {
      if (button) button.disabled = false;
    }
  });

  document.getElementById("addressForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (!accountClient || !accountUser) return;
    const label = document.getElementById("newAddressLabel").value.trim();
    const address = document.getElementById("newAddressText").value.trim();
    if (address.length < 10) {
      message(authMessage, "Please enter a complete delivery address.", true);
      return;
    }
    const current = readSavedAddresses(accountUser.user_metadata || {});
    const makeDefault = document.getElementById("newAddressDefault").checked || current.length === 0;
    const next = [
      ...current.map(item => ({ ...item, isDefault: makeDefault ? false : item.isDefault })),
      { id: "address-" + Date.now().toString(36), label: label || "Saved address", address, isDefault: makeDefault }
    ];
    const button = event.submitter;
    if (button) button.disabled = true;
    try {
      await persistAddresses(next, "Your address has been saved.");
      document.getElementById("addressForm").reset();
    } catch (error) {
      message(authMessage, error.message || "Your address could not be saved.", true);
    } finally {
      if (button) button.disabled = false;
    }
  });

  document.getElementById("savedAddresses").addEventListener("click", async event => {
    const makeDefaultButton = event.target.closest("[data-address-default]");
    const removeButton = event.target.closest("[data-address-remove]");
    if (!makeDefaultButton && !removeButton) return;
    const current = readSavedAddresses(accountUser?.user_metadata || {});
    let next = current;
    if (makeDefaultButton) {
      const id = makeDefaultButton.dataset.addressDefault;
      next = current.map(item => ({ ...item, isDefault: item.id === id }));
    } else {
      const id = removeButton.dataset.addressRemove;
      next = current.filter(item => item.id !== id);
      if (next.length && !next.some(item => item.isDefault)) next[0].isDefault = true;
    }
    try {
      await persistAddresses(next, makeDefaultButton ? "Your default address has been updated." : "The address has been removed.");
    } catch (error) {
      message(authMessage, error.message || "Your address book could not be updated.", true);
    }
  });

  document.getElementById("themePreference").addEventListener("change", event => applyTheme(event.target.value));

  document.getElementById("preferencesForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (!accountClient || !accountUser) return;
    const button = event.submitter;
    if (button) button.disabled = true;
    const preferences = {
      ...(accountUser.user_metadata?.preferences || {}),
      theme: document.getElementById("themePreference").value,
      orderUpdates: document.getElementById("orderUpdates").checked,
      specialOffers: document.getElementById("specialOffers").checked
    };
    applyTheme(preferences.theme);
    try {
      const meta = accountUser.user_metadata || {};
      const { data, error } = await accountClient.auth.updateUser({ data: { ...meta, preferences } });
      if (error) throw error;
      accountUser = data.user || accountUser;
      message(authMessage, "Your preferences have been saved.", false);
      setProfileTab("preferences");
    } catch (error) {
      message(authMessage, error.message || "Your preferences could not be saved.", true);
    } finally {
      if (button) button.disabled = false;
    }
  });

  document.getElementById("passwordResetBtn").addEventListener("click", async event => {
    if (!accountClient || !accountUser?.email) return;
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const { error } = await accountClient.auth.resetPasswordForEmail(accountUser.email, {
        redirectTo: authRedirectUrl()
      });
      if (error) throw error;
      message(authMessage, "A password reset link has been sent to your account email.", false);
    } catch (error) {
      message(authMessage, error.message || "The password reset link could not be sent.", true);
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById("signOutBtn").addEventListener("click", async () => {
    if (!accountClient) return;
    const { error } = await accountClient.auth.signOut();
    if (error) message(authMessage, error.message, true);
    else {
      await accountSetUser(null);
      setAuthMode("signin");
      message(authMessage, "You have been signed out.", false);
    }
  });


  document.getElementById("recoveryForm").addEventListener("submit", async event => {
    event.preventDefault();
    const password = document.getElementById("recoveryPassword").value;
    const confirmation = document.getElementById("recoveryPasswordConfirm").value;
    if (password.length < 8) {
      message(authMessage, "Use a password with at least 8 characters.", true);
      return;
    }
    if (password !== confirmation) {
      message(authMessage, "The passwords do not match.", true);
      return;
    }
    const button = event.submitter;
    if (button) button.disabled = true;
    try {
      const { error } = await accountClient.auth.updateUser({ password });
      if (error) throw error;
      accountRecoveryMode = false;
      document.getElementById("recoveryForm").reset();
      accountRender();
      message(authMessage, "Your password has been updated. You can keep ordering.", false);
    } catch (error) {
      message(authMessage, error.message || "Your password could not be updated.", true);
    } finally {
      if (button) button.disabled = false;
    }
  });

  document.getElementById("refreshOrders").addEventListener("click", accountLoadOrders);
  document.getElementById("checkoutBtn").onclick = () => {
    if (Object.keys(cart).length) {
      back.classList.remove("open");
      openCheckout();
    }
  };
  document.getElementById("closeCheckout").addEventListener("click", closeCheckout);
  checkoutModal.addEventListener("click", event => {
    if (event.target === checkoutModal) closeCheckout();
  });

  document.querySelectorAll("[data-payment-method]").forEach(button => {
    button.addEventListener("click", () => selectPaymentMethod(button.dataset.paymentMethod));
  });

  checkoutForm.onsubmit = async event => {
    event.preventDefault();
    if (!accountUser) {
      closeCheckout();
      accountOpen();
      pendingCheckout = true;
      message(authMessage, "Sign in to finish placing your order.", false);
      return;
    }
    if (!Object.keys(cart).length) {
      message(checkoutMessage, "Your bag is empty. Add a dish before checkout.", true);
      return;
    }
    if (!apiUrl || config.orderPlacementEnabled !== true) {
      message(checkoutMessage, "Ordering is temporarily unavailable while the restaurant finishes its secure order-service setup. Your bag is still here.", true);
      return;
    }

    const form = new FormData(checkoutForm);
    const customer = {
      name: String(form.get("name") || "").trim(),
      phone: String(form.get("phone") || "").trim(),
      address: String(form.get("address") || "").trim()
    };
    const phoneDigits = customer.phone.replace(/\\D/g, "");
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      message(checkoutMessage, "Enter a valid phone number with 10 to 15 digits.", true);
      document.getElementById("checkoutPhone").focus();
      return;
    }
    const items = Object.entries(cart).map(([id, quantity]) => ({
      id: Number(id), quantity: Number(quantity)
    })).filter(item => Number.isSafeInteger(item.id) && item.quantity > 0);
    const paymentMethod = String(form.get("payment") || "online_ui");

    placeOrderButton.disabled = true;
    placeOrderButton.textContent = "Preparing your order…";
    message(checkoutMessage, "Checking item availability and confirming the latest menu prices…", false);

    try {
      const currentMeta = accountUser.user_metadata || {};
      const { data: profile, error: profileError } = await accountClient.auth.updateUser({
        data: {
          ...currentMeta,
          full_name: customer.name,
          phone: customer.phone,
          address: customer.address,
          addresses: mergeDeliveryAddress(currentMeta, customer.address)
        }
      });
      if (profileError) throw profileError;
      accountUser = profile.user || accountUser;
      updateAccountButton();

      const result = await accountApiFetch({ customer, items, paymentMethod });
      if (!result.success || !result.orderId) {
        throw new Error("The restaurant could not save your order. Please try again.");
      }

      if (paymentMethod === "cod") {
        finishOrder("Your order has been received. Pay in cash on delivery.");
      } else {
        finishOrder("Your order has been received. No online payment was collected.");
      }
    } catch (error) {
      message(checkoutMessage, error.message || "Your order could not be placed. Please try again.", true);
    } finally {
      placeOrderButton.disabled = false;
      placeOrderButton.textContent = "Place order";
    }
  };

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (accountModal.classList.contains("open")) accountClose();
      if (checkoutModal.classList.contains("open")) closeCheckout();
    }
  });

  window.SaffronStoneAccount = {
    open: accountOpen,
    refreshOrders: accountLoadOrders
  };
})();