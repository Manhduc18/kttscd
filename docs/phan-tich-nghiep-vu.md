# Phân tích nghiệp vụ quản lý tài sản cố định

## Phạm vi và quy tắc nghiệp vụ

- **Ghi tăng** tạo hồ sơ và chứng từ trong một giao dịch. Nhập mã duy nhất đang có hiệu lực, ngày ghi tăng, nhóm, bộ phận, nguyên giá, giá trị thu hồi ước tính, thời gian khấu hao và số chứng từ. Có thể nhập ngày chứng từ và ngày đưa vào sử dụng riêng. Hai ngày này mặc định theo ngày ghi tăng.
- **Điều chuyển** lưu bộ phận giao, bộ phận nhận và ngày chứng từ. Bộ phận nhận chịu khấu hao kể từ ngày điều chuyển.
- **Ghi giảm** kết thúc quản lý và khấu hao từ ngày chứng từ. **Thanh lý** áp dụng cùng quy tắc dừng và ghi thêm số tiền thu thanh lý. Hai nghiệp vụ đều giữ hồ sơ và lịch sử.
- Ngày chứng từ nằm trong kỳ còn mở, không sau ngày hiện tại và không trước ngày biến động gần nhất của tài sản. Các nghiệp vụ cùng ngày được sắp xếp theo thứ tự ghi sổ.
- **Chốt khấu hao** thực hiện theo thứ tự tháng và chỉ với tháng đã kết thúc. Một kỳ đã chốt lưu các dòng phân bổ và khóa chứng từ thuộc kỳ đó. Quản trị viên có thể mở lại kỳ đã chốt gần nhất, lưu phiên bản cũ và ghi lý do.
- **Điều chỉnh chứng từ** hủy hiệu lực chứng từ gần nhất trong kỳ mở rồi lập chứng từ thay thế nếu cần. Chứng từ cũ vẫn có trong lịch sử, kèm lý do, người hủy và ngày hủy. Nếu hủy ghi tăng, hồ sơ cũ được lưu để tra cứu và mã tài sản được phép dùng lại.
- **Báo cáo** dùng dữ liệu theo thời điểm của kỳ đã chọn. Sổ TSCĐ lấy bộ phận tại cuối khoảng kỳ hoặc tại thời điểm ghi giảm. Bảng phân bổ dùng bộ phận của từng dòng đã chốt. Báo cáo biến động tổng hợp nguyên giá, điều chuyển, ghi tăng, ghi giảm, khấu hao và thu thanh lý.

### Phương pháp khấu hao của đồ án

Giá trị tính khấu hao bằng nguyên giá trừ giá trị thu hồi ước tính. Mỗi tháng dương lịch sử dụng trọn vẹn tính một phần bằng nhau, lấy giá trị tính khấu hao chia cho số tháng sử dụng. Phần tháng bằng số ngày sử dụng thực tế trong tháng chia cho số ngày của tháng.

Ứng dụng tính số tiền lũy kế tại mốc đầu và cuối của từng đoạn, làm tròn mỗi mốc đến đồng rồi lấy hiệu. Các đoạn cộng lại đúng tổng khấu hao. Ngày đưa vào sử dụng được tính, ngày điều chuyển tính cho bộ phận nhận và khấu hao dừng ngay đầu ngày ghi giảm hoặc thanh lý. Số tiền được giới hạn bằng giá trị còn được khấu hao. Hồ sơ ghi giảm hiển thị cả số chưa chốt đến ngày giảm và giá trị tại ngày giảm. Số đã chốt từ phiên bản trước được tính vào giới hạn này.

### Phân quyền

| Chức năng | Người xem | Kế toán | Quản trị viên |
| --- | :---: | :---: | :---: |
| Đăng nhập, đổi mật khẩu, tra cứu và xuất báo cáo | ✓ | ✓ | ✓ |
| Ghi tăng, điều chuyển, ghi giảm và thanh lý | | ✓ | ✓ |
| Chốt khấu hao | | ✓ | ✓ |
| Hủy hiệu lực chứng từ trong kỳ mở | | ✓ | ✓ |
| Mở lại kỳ và tải bản chốt cũ | | | ✓ |
| Quản lý danh mục, tài khoản và quyền | | | ✓ |

## Use Case

```mermaid
flowchart LR
    V["Người xem"]
    K["Kế toán"]
    A["Quản trị viên"]
    subgraph APP["Sổ Tài Sản"]
        Login([Đăng nhập / đổi mật khẩu])
        Read([Tra cứu tài sản và chứng từ])
        Increase([Ghi tăng])
        Move([Điều chuyển])
        Decrease([Ghi giảm / thanh lý])
        Preview([Xem khấu hao theo kỳ])
        Post([Chốt khấu hao])
        Report([Lập sổ và báo cáo])
        Excel([Xuất Excel])
        Catalog([Quản lý danh mục])
        Accounts([Quản lý tài khoản và vai trò])
        Correct([Hủy hiệu lực chứng từ])
        Reopen([Mở lại kỳ và lưu bản chốt cũ])
    end
    A -. Kế thừa quyền .-> K
    K -. Kế thừa quyền .-> V
    V --- Login
    V --- Read
    V --- Preview
    V --- Report
    V --- Excel
    K --- Increase
    K --- Move
    K --- Decrease
    K --- Post
    K --- Correct
    A --- Catalog
    A --- Accounts
    A --- Reopen
```

## Activity · Ghi nhận biến động

```mermaid
flowchart TD
    Start((Bắt đầu)) --> Select[Chọn loại chứng từ và nhập thông tin]
    Select --> Check{Có quyền và dữ liệu hợp lệ?}
    Check -- Không --> Error[Hiển thị lỗi]
    Error --> Select
    Check -- Có --> Period{Ngày thuộc kỳ còn mở?}
    Period -- Không --> Error
    Period -- Có --> Type{Loại chứng từ}
    Type -- Ghi tăng --> Add[Tạo hồ sơ và chứng từ ghi tăng]
    Type -- Điều chuyển --> Transfer[Kiểm tra nơi nhận và lưu bộ phận mới]
    Type -- Ghi giảm --> Remove[Ghi ngày tài sản rời sổ]
    Type -- Thanh lý --> Dispose[Ghi ngày tài sản rời sổ và tiền thu]
    Add --> Commit[Lưu chứng từ và hồ sơ trong một giao dịch]
    Transfer --> Commit
    Remove --> Commit
    Dispose --> Commit
    Commit --> End((Mở hồ sơ tài sản))
```

## Sequence · Chốt khấu hao

```mermaid
sequenceDiagram
    actor K as Kế toán
    participant C as DepreciationController
    participant L as Ledger
    participant D as SQL Server
    K->>C: Chọn kỳ khấu hao
    C->>L: Đọc số liệu kỳ
    L->>D: Đọc kỳ, hồ sơ và lịch sử bộ phận
    D-->>L: Dữ liệu tài sản và chứng từ
    L-->>C: Bảng dự tính hoặc số liệu đã chốt
    C-->>K: Hiển thị bảng phân bổ
    K->>C: Xác nhận chốt kỳ
    C->>L: PostPeriod
    L->>D: Bắt đầu giao dịch và lấy khóa sổ
    L->>D: Kiểm tra kỳ kế tiếp và tính lại phân bổ
    alt Kỳ hợp lệ
        L->>D: Lưu kỳ và các dòng phân bổ, commit
        L-->>C: Kỳ đã chốt
        C-->>K: Hiển thị bảng đã ghi sổ
    else Kỳ không đủ điều kiện
        L->>D: Kết thúc giao dịch
        L-->>C: Lỗi nghiệp vụ
        C-->>K: Hiển thị lý do
    end
```

## Class Diagram

```mermaid
classDiagram
    class Asset {
        +int Id
        +string Code
        +decimal Cost
        +decimal Residual
        +int UsefulMonths
        +DateOnly StartDate
        +DateOnly? InServiceDate
        +DateOnly? EndDate
    }
    class Movement {
        +int Id
        +MovementKind Kind
        +DateOnly Date
        +string Document
        +decimal Proceeds
    }
    class Department {
        +int Id
        +string Code
        +string Name
    }
    class AssetCategory {
        +int Id
        +string Name
        +int Months
    }
    class Allocation {
        +int Id
        +DateOnly Month
        +decimal Amount
    }
    class DepreciationPeriod {
        +DateOnly Month
        +DateTime PostedUtc
        +string Operator
    }
    class StaffAccount {
        +string Username
        +string PasswordHash
        +string Role
        +bool Active
    }
    class MovementVoid {
        +int MovementId
        +string Operator
        +string Reason
    }
    class PeriodReopening {
        +DateOnly Month
        +string Snapshot
        +string Reason
    }
    class Ledger {
        +Increase(input, operator)
        +Move(input, operator)
        +Depreciation(month)
        +PostPeriod(month, operator)
        +VoidMovement(assetId, movementId, reason, operator)
        +ReopenPeriod(month, reason, operator)
    }
    class AssetDb
    class AssetsController
    class MovementsController
    class DepreciationController
    AssetsController ..> Ledger
    MovementsController ..> Ledger
    DepreciationController ..> Ledger
    Ledger ..> AssetDb
    AssetDb ..> StaffAccount
    Asset "*" --> "1" AssetCategory
    Asset "*" --> "1" Department : bộ phận hiện tại
    Asset "1" --> "*" Movement
    Asset "1" --> "*" Allocation
    Allocation "*" --> "1" DepreciationPeriod
    Allocation "*" --> "1" Department
    Movement "*" --> "0..1" Department : nơi giao
    Movement "*" --> "0..1" Department : nơi nhận
    Movement "1" --> "0..1" MovementVoid
    Ledger ..> PeriodReopening
```

## ERD · SQL Server

```mermaid
erDiagram
    CATEGORIES ||--o{ ASSETS : classifies
    DEPARTMENTS ||--o{ ASSETS : manages
    ASSETS ||--o{ MOVEMENTS : records
    DEPARTMENTS o|--o{ MOVEMENTS : sends
    DEPARTMENTS o|--o{ MOVEMENTS : receives
    ASSETS ||--o{ ALLOCATIONS : depreciates
    DEPARTMENTS ||--o{ ALLOCATIONS : receives
    PERIODS ||--o{ ALLOCATIONS : posts
    MOVEMENTS ||--o| MOVEMENTVOIDS : can_be_voided
    CATEGORIES {
        int Id PK
        string Code UK
        string Name
        int Months
    }
    DEPARTMENTS {
        int Id PK
        string Code UK
        string Name
    }
    ASSETS {
        int Id PK
        string Code UK
        string Name
        string Origin
        bool Voided
        int CategoryId FK
        int DepartmentId FK
        date StartDate
        date InServiceDate
        date EndDate
        decimal Cost
        decimal Residual
        int UsefulMonths
    }
    MOVEMENTS {
        int Id PK
        int AssetId FK
        int FromDepartmentId FK
        int ToDepartmentId FK
        int Kind
        date Date
        string Document
        date DocumentDate
        string Operator
        string Note
        decimal Proceeds
        guid RequestId UK
    }
    PERIODS {
        date Month PK
        datetime PostedUtc
        string Operator
    }
    ALLOCATIONS {
        int Id PK
        int AssetId FK
        int DepartmentId FK
        date Month FK
        decimal Amount
    }
    ACCOUNTS {
        int Id PK
        string Username UK
        string DisplayName
        string PasswordHash
        string Role
        bool Active
        string Stamp
    }
    MOVEMENTVOIDS {
        int MovementId PK, FK
        string Reason
        string Operator
        datetime CreatedUtc
    }
    PERIODREOPENINGS {
        int Id PK
        date Month
        string Snapshot
        string Reason
        string Operator
        datetime CreatedUtc
    }
```

Một tài sản có tối đa một dòng phân bổ cho từng cặp kỳ và bộ phận. Chứng từ và kỳ chốt lưu tên người ghi tại thời điểm phát sinh để lịch sử thể hiện tên khi thực hiện.
