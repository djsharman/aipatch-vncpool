VNCPOOL_URL ?= https://localhost:7201
NODE        ?= node
VITEST      := cd backend && npx vitest
TEST_ENV    := NODE_TLS_REJECT_UNAUTHORIZED=0 TEST_BASE_URL=$(VNCPOOL_URL)

# Host dir for the screenshot bind mount, sourced from .env (gitignored deploy
# config) so no internal path is hardcoded in this tracked file. The e2e
# screenshot-region suite reads VNCPOOL_SCREENSHOTS_DIR to locate captured files
# on the host side of the mount. Fresh clones without .env fall back to a
# generic relative dir.
SCREENSHOTS_DIR ?= $(or $(shell sed -n 's/^SCREENSHOTS_DIR=//p' .env 2>/dev/null),./screenshots)
export VNCPOOL_SCREENSHOTS_DIR := $(SCREENSHOTS_DIR)

# Auto-include the hp overlay when present (uinput passthrough, /tmp share, etc).
# Portable installs without the overlay fall back to Xvfb + xdotool synthesis.
COMPOSE := docker compose -f docker-compose.yml $(if $(wildcard docker-compose.hp.yml),-f docker-compose.hp.yml)

.DEFAULT_GOAL := help

# ── Help ──────────────────────────────────────────────────────────────────────

.PHONY: help
help:
	@echo ""
	@echo "vncPool — available make targets"
	@echo ""
	@echo "  System"
	@echo "    build          Build the Docker images"
	@echo "    up             Start all containers (detached)"
	@echo "    down           Stop and remove containers"
	@echo "    restart        Rebuild images and restart containers"
	@echo "    logs           Stream logs from the backend container"
	@echo "    ps             Show running container status"
	@echo ""
	@echo "  Testing"
	@echo "    test           Run all tests (unit + integration + e2e)"
	@echo "    test-unit      Run unit tests only"
	@echo "    test-int       Run integration tests only (requires stack to be up)"
	@echo "    test-e2e       Run all e2e tests against the live service"
	@echo "    test-e2e-lease Run lease lifecycle e2e tests"
	@echo "    test-e2e-status Run status and uploads e2e tests"
	@echo "    test-e2e-admin  Run admin endpoint e2e tests"
	@echo "    test-e2e-browser Run browser interaction e2e tests"
	@echo "    test-e2e-query  Run eval_js / query_selector / wait_for_* e2e tests"
	@echo "    test-e2e-window  Run window sizing e2e tests
	@echo "    test-e2e-app    Run native app launch e2e tests"
	@echo "    test-e2e-ocr    Run OCR locate e2e tests"
	@echo "    test-e2e-region Run screenshot region e2e tests"
	@echo "    test-e2e-input  Run input methods and multi-click e2e tests"
	@echo "    test-e2e-multi-browser Run multi-browser lifecycle e2e tests"
	@echo ""
	@echo "  Misc"
	@echo "    typecheck      Run TypeScript type checking (no emit)"
	@echo ""
	@echo "  Options"
	@echo "    VNCPOOL_URL    Override the service URL (default: $(VNCPOOL_URL))"
	@echo ""

# ── System ────────────────────────────────────────────────────────────────────

.PHONY: build
build: ## Build Docker images
	$(COMPOSE) build

.PHONY: up
up: ## Start all containers in the background
	$(COMPOSE) up -d

.PHONY: down
down: ## Stop and remove containers
	$(COMPOSE) down

.PHONY: restart
restart: ## Rebuild images and restart containers
	$(COMPOSE) build
	$(COMPOSE) up -d

.PHONY: logs
logs: ## Stream logs from the backend container
	$(COMPOSE) logs -f vncpool-backend

.PHONY: ps
ps: ## Show container status
	$(COMPOSE) ps

# ── Tests ─────────────────────────────────────────────────────────────────────

.PHONY: test-unit
test-unit: ## Run unit tests (no service required)
	cd backend && npx vitest run src/tests/unit/

.PHONY: test-int
test-int: ## Run integration tests (requires stack to be up)
	cd backend && $(TEST_ENV) npx vitest run src/tests/integration/

.PHONY: test-e2e-lease
test-e2e-lease: ## Lease lifecycle e2e tests
	VNCPOOL_URL=$(VNCPOOL_URL) $(NODE) tests/e2e/test-lease-lifecycle.mjs

.PHONY: test-e2e-status
test-e2e-status: ## Status and uploads e2e tests
	VNCPOOL_URL=$(VNCPOOL_URL) $(NODE) tests/e2e/test-status.mjs

.PHONY: test-e2e-admin
test-e2e-admin: ## Admin endpoint e2e tests
	VNCPOOL_URL=$(VNCPOOL_URL) $(NODE) tests/e2e/test-admin.mjs

.PHONY: test-e2e-browser
test-e2e-browser: ## Browser interaction e2e tests (launches Chrome)
	VNCPOOL_URL=$(VNCPOOL_URL) $(NODE) tests/e2e/test-browser-interact.mjs

.PHONY: test-e2e-window
test-e2e-window: ## Window sizing e2e tests (launches Chrome)
	VNCPOOL_URL=$(VNCPOOL_URL) $(NODE) tests/e2e/test-window-sizing.mjs

.PHONY: test-e2e-query
test-e2e-query: ## eval_js / query_selector / wait_for_* e2e tests (launches Chrome)
	VNCPOOL_URL=$(VNCPOOL_URL) $(NODE) tests/e2e/test-browser-query.mjs

.PHONY: test-e2e-app
test-e2e-app: ## Native app launch e2e tests
	VNCPOOL_URL=$(VNCPOOL_URL) $(NODE) tests/e2e/test-app-launch.mjs

.PHONY: test-e2e-ocr
test-e2e-ocr: ## OCR locate e2e tests
	VNCPOOL_URL=$(VNCPOOL_URL) $(NODE) tests/e2e/test-ocr-locate.mjs

.PHONY: test-e2e-region
test-e2e-region: ## Screenshot region e2e tests
	VNCPOOL_URL=$(VNCPOOL_URL) $(NODE) tests/e2e/test-screenshot-region.mjs

.PHONY: test-e2e-input
test-e2e-input: ## Input methods and multi-click e2e tests
	VNCPOOL_URL=$(VNCPOOL_URL) $(NODE) tests/e2e/test-input-methods.mjs

.PHONY: test-e2e-multi-browser
test-e2e-multi-browser: ## Multi-browser lifecycle e2e tests
	VNCPOOL_URL=$(VNCPOOL_URL) $(NODE) tests/e2e/test-multi-browser.mjs

.PHONY: test-e2e
test-e2e: ## Run all e2e tests against the live service
	VNCPOOL_URL=$(VNCPOOL_URL) $(NODE) tests/e2e/run-all.mjs

.PHONY: test
test: test-unit test-int test-e2e ## Run all tests (unit + integration + e2e)

.PHONY: test-ci
test-ci: ## CI-friendly test run (JSON to stdout for pre-push hook)
	@cd backend && \
	  TEST_BASE_URL=$(VNCPOOL_URL) \
	  NODE_TLS_REJECT_UNAUTHORIZED=0 \
	  npx vitest run --reporter=json --no-file-parallelism \
	    --outputFile=/tmp/vitest-$$$$.json > /dev/null && \
	  cat /tmp/vitest-$$$$.json && \
	  rm -f /tmp/vitest-$$$$.json

# ── Misc ──────────────────────────────────────────────────────────────────────

.PHONY: typecheck
typecheck: ## TypeScript type check (no emit)
	cd backend && npx tsc --noEmit
