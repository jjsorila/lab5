# Multi-Agent System Architecture (Simplified with Order Trace & Idempotency)

## Architecture Diagram

~~~mermaid
flowchart TD
    Actor(["Actor"])
    Portal["Inventory Web Portal<br/>(Generates idempotency_key)"]

    subgraph Ollama ["Ollama"]
        Router["Router Agent<br/>(Orchestrator - qwen3:4b)"]
        Report["Report Agent (SLM)"]
        SupplierAgent["Supplier Agent<br/>(qwen2.5:3b)"]
        InventoryAgent["Inventory Agent (SLM)"]
        OrderAgent["Order Agent<br/>(llama3.2:3b)"]
        FAQ["FAQ Agent (SLM)"]
    end

    DocStorage[("Document Storage<br/>(Local folder)")]

    %% External Suppliers (Left)
    S1["Supplier 1 (API)"]
    S2["Supplier 2 (API)"]
    S3["Supplier 3 (API)"]

    %% Single Backend & Single DB (Right)
    Backend["Inventory-BE (API)<br/>(/inventory & /orders)<br/><i>Idempotency Check</i>"]
    DB[("Inventory DB<br/>(stock & orders tables)<br/><i>UNIQUE idempotency_key</i>")]

    %% === Connections ordered Left-to-Right to preserve original layout ===
    %% Link 0 (Active)
    Actor -->|"1. Create an Order for GTA6<br/>for supplier with most stock"| Portal
    %% Link 1 (Active)
    Portal -->|"2. Send prompt +<br/>idempotency_key (UUID)"| Router

    %% Router Fan-Out (Left to Right: Report, Supplier, Inventory, Order, FAQ)
    %% Link 2 (Inactive)
    Router --> Report
    %% Link 3 (Active)
    Router <-->|"3. Find supplier with most stock<br/>5. Return top supplier"| SupplierAgent
    %% Link 4 (Inactive)
    Router --> InventoryAgent
    %% Link 5 (Active)
    Router -->|"6. Create order for top supplier<br/>+ idempotency_key"| OrderAgent
    %% Link 6 (Inactive)
    Router --> FAQ

    %% Internal & FAQ Paths
    %% Link 7 (Inactive)
    Report --> SupplierAgent
    %% Link 8 (Inactive)
    Report --> InventoryAgent
    %% Link 9 (Inactive)
    FAQ --> DocStorage

    %% Supplier APIs (Left)
    %% Links 10, 11, 12 (Active)
    SupplierAgent <-->|"4. Query stock levels"| S1
    SupplierAgent <-->|"4. Query stock levels"| S2
    SupplierAgent <-->|"4. Query stock levels"| S3

    %% Backend & DB (Right)
    %% Link 13 (Inactive)
    InventoryAgent -->|"Adjust stock<br/>(transfers, damage, audit)"| Backend
    %% Link 14 (Active)
    OrderAgent -->|"7. POST /orders<br/>(Header: Idempotency-Key)"| Backend
    %% Link 15 (Active)
    Backend -->|"8. Check key & Save PO<br/><i>Stock increases upon receiving</i>"| DB

    %% === Single Yellow Styling for Active Trace ===
    linkStyle 0,1,3,5,10,11,12,14,15 stroke:#eab308,stroke-width:3px,color:#eab308

    %% === Subtle Styling for Inactive Paths ===
    linkStyle 2,4,6,7,8,9,13 stroke:#6b7280,stroke-width:1px,stroke-dasharray: 5 5
~~~

## Sequence Diagrams (Before vs. After Idempotency Check)

### 1. Before (Direct DB Access, No Idempotency Check)

~~~mermaid
sequenceDiagram
    actor U as Actor
    participant Portal as Inventory Web Portal
    participant Router as Router Agent
    participant Supplier as Supplier Agent
    participant SupAPI as Supplier 1-3 (APIs)
    participant Order as Order Agent
    participant DB as Inventory DB

    U->>Portal: 1. Create an Order for GTA6 for supplier with most stock
    Portal->>Router: 2. Send prompt
    Router->>Supplier: 3. Find supplier with most stock
    Supplier->>SupAPI: 4. Query stock levels
    SupAPI-->>Supplier: Stock counts
    Supplier-->>Router: 5. Return top supplier
    Router->>Order: 6. Create order for top supplier
    Order->>DB: 7. Direct INSERT into orders table
    DB-->>Order: Order #1 saved
    Note over Order,DB: If Order Agent retries/times out,<br/>it inserts a duplicate Order #2
    Order-->>Router: Order created
    Router-->>Portal: Return confirmation
    Portal-->>U: Display result
~~~

### 2. After (API-Driven + Idempotency Check)

~~~mermaid
sequenceDiagram
    actor U as Actor
    participant Portal as Inventory Web Portal
    participant Router as Router Agent (qwen3:4b)
    participant Supplier as Supplier Agent (qwen2.5:3b)
    participant SupAPI as Supplier 1-3 (APIs)
    participant Order as Order Agent (llama3.2:3b)
    participant BE as Inventory-BE (API)
    participant DB as Inventory DB

    U->>Portal: 1. Create an Order for GTA6 for supplier with most stock
    Note over Portal: Generates idempotency_key (UUID)
    Portal->>Router: 2. Send prompt + idempotency_key (UUID)
    Router->>Supplier: 3. Find supplier with most stock
    Supplier->>SupAPI: 4. Query stock levels
    SupAPI-->>Supplier: Stock counts
    Supplier-->>Router: 5. Return top supplier
    Router->>Order: 6. Create order for top supplier + idempotency_key
    Order->>BE: 7. POST /orders (Header: Idempotency-Key)
    BE->>DB: 8. Check idempotency_key in orders table

    alt Key does NOT exist (First Request)
        DB-->>BE: Not found
        BE->>DB: Save PO (status: PENDING, UNIQUE idempotency_key)
        Note over DB: Stock increases upon receiving
        DB-->>BE: Order #1 saved
        BE-->>Order: 201 Created (Order #1)
    else Key ALREADY exists (Retry / Duplicate)
        DB-->>BE: Existing Order #1 found
        Note over BE: Skip insert to prevent duplicate
        BE-->>Order: 200 OK (Existing Order #1)
    end

    Order-->>Router: Order confirmed (PENDING)
    Router-->>Portal: Return confirmation
    Portal-->>U: Display result
~~~

## Model Assignments

* **Router Agent (`qwen3:4b`):** Uses thinking mode for reliable multi-step planning and delegation.
* **Supplier Agent (`qwen2.5:3b`):** Lightweight and fast for read-only supplier stock lookups.
* **Order Agent (`llama3.2:3b`):** Lightweight (~2 GB) model with native tool calling for sending `POST /orders` payloads to `Inventory-BE`.

## Order Trace Steps (Highlighted in Yellow)

1. **User Request:** The Actor submits *"Create an Order for GTA6 for supplier with most stock"* via the **Inventory Web Portal**.
2. **Routing & Key Generation:** The portal generates a unique **`idempotency_key` (UUID)** for the request and forwards it with the prompt to the **Router Agent (Orchestrator - `qwen3:4b`)**.
3. **Supplier Lookup:** The Router Agent asks the **Supplier Agent (`qwen2.5:3b`)** to find which supplier has the most stock of GTA6.
4. **External API Check:** The Supplier Agent queries **Supplier 1, 2, and 3 APIs** for current stock levels.
5. **Return Result:** The Supplier Agent returns the winning supplier to the Router Agent.
6. **Order Delegation:** The Router Agent instructs the **Order Agent (`llama3.2:3b`)** to create an order for that supplier, passing along the `idempotency_key`.
7. **API Call:** The Order Agent calls `POST /orders` on **Inventory-BE (API)** with `Idempotency-Key` in the request header.
8. **Idempotency Check & Persistence:** **Inventory-BE** checks the `UNIQUE idempotency_key` column in the `orders` table of **Inventory DB**. If the key already exists (e.g., from a retry), it returns the existing order; otherwise, it saves the new Purchase Order with a `PENDING` status (stock levels only increase once the order is received).

## Key Architectural Changes Applied

* **Removed Direct DB Access:** `Order Agent` now routes through `Inventory-BE (API)` instead of connecting directly to `Inventory DB`. This keeps your single-backend, single-database footprint intact while ensuring the API—not an SLM—owns SQL queries, validation, and the separation between `orders` and `stock` tables.
* **Added Idempotency Protection:** Generating a UUID in the portal and enforcing a `UNIQUE idempotency_key` constraint in the `orders` table prevents duplicate orders if the user double-clicks or the `Order Agent` retries a timed-out request.

## Pros & Cons

### Pros (What's Good)

* **Safer Database:** The Order Agent cannot touch the database directly. Everything passes through the backend API first, preventing the AI from accidentally modifying or deleting data.
* **Duplicate-Order Protection:** Using an `idempotency_key` with a `UNIQUE` constraint ensures retries from the Order Agent won't create duplicate orders.
* **Easy to Build and Run:** Keeping just one backend and one database makes the setup lightweight, affordable, and much easier to test and fix.
* **Data Stays in Sync:** Since stock and orders live in the same database, keeping numbers accurate is straightforward without needing complex extra tools.
* **Easy to Upgrade Later:** Keeping `/inventory` and `/orders` neatly separated inside one backend makes it simple to split them apart later if the system grows.

### Cons (What to Watch Out For)

* **Orders Only Stay Internal:** Right now, the Order Agent only saves the order in our own database—it does not actually send the purchase order to the supplier's system.
* **No Approval Check:** The AI creates the order immediately. If it misreads the quantity or picks the wrong supplier, there is no "Confirm Order" button to catch the mistake first.
* **One Failure Affects Everything:** Because everything shares one backend and database, if that server goes down or slows down, both stock lookups and ordering stop working.
* **Heavy on Memory:** Running multiple AI agents inside one Ollama setup can use a lot of computer memory and slow down responses.