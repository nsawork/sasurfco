using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialPostgres : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AspNetRoles",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    NormalizedName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    ConcurrencyStamp = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AspNetRoles", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "AspNetUsers",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    NormalizedUserName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    Email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    NormalizedEmail = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    EmailConfirmed = table.Column<bool>(type: "boolean", nullable: false),
                    PasswordHash = table.Column<string>(type: "text", nullable: true),
                    SecurityStamp = table.Column<string>(type: "text", nullable: true),
                    ConcurrencyStamp = table.Column<string>(type: "text", nullable: true),
                    PhoneNumber = table.Column<string>(type: "text", nullable: true),
                    PhoneNumberConfirmed = table.Column<bool>(type: "boolean", nullable: false),
                    TwoFactorEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    LockoutEnd = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    LockoutEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    AccessFailedCount = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AspNetUsers", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "SurfSpots",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Slug = table.Column<string>(type: "character varying(140)", maxLength: 140, nullable: false),
                    Region = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Country = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    Latitude = table.Column<double>(type: "double precision", nullable: false),
                    Longitude = table.Column<double>(type: "double precision", nullable: false),
                    Description = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    ForecastLatitude = table.Column<double>(type: "double precision", nullable: true),
                    ForecastLongitude = table.Column<double>(type: "double precision", nullable: true),
                    BeachFacingDeg = table.Column<double>(type: "double precision", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SurfSpots", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "AspNetRoleClaims",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    RoleId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClaimType = table.Column<string>(type: "text", nullable: true),
                    ClaimValue = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AspNetRoleClaims", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AspNetRoleClaims_AspNetRoles_RoleId",
                        column: x => x.RoleId,
                        principalTable: "AspNetRoles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AspNetUserClaims",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClaimType = table.Column<string>(type: "text", nullable: true),
                    ClaimValue = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AspNetUserClaims", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AspNetUserClaims_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AspNetUserLogins",
                columns: table => new
                {
                    LoginProvider = table.Column<string>(type: "text", nullable: false),
                    ProviderKey = table.Column<string>(type: "text", nullable: false),
                    ProviderDisplayName = table.Column<string>(type: "text", nullable: true),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AspNetUserLogins", x => new { x.LoginProvider, x.ProviderKey });
                    table.ForeignKey(
                        name: "FK_AspNetUserLogins_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AspNetUserRoles",
                columns: table => new
                {
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    RoleId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AspNetUserRoles", x => new { x.UserId, x.RoleId });
                    table.ForeignKey(
                        name: "FK_AspNetUserRoles_AspNetRoles_RoleId",
                        column: x => x.RoleId,
                        principalTable: "AspNetRoles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AspNetUserRoles_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AspNetUserTokens",
                columns: table => new
                {
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    LoginProvider = table.Column<string>(type: "text", nullable: false),
                    Name = table.Column<string>(type: "text", nullable: false),
                    Value = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AspNetUserTokens", x => new { x.UserId, x.LoginProvider, x.Name });
                    table.ForeignKey(
                        name: "FK_AspNetUserTokens_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ContentReports",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReporterId = table.Column<Guid>(type: "uuid", nullable: false),
                    TargetType = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    TargetId = table.Column<Guid>(type: "uuid", nullable: false),
                    Reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ContentReports", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ContentReports_AspNetUsers_ReporterId",
                        column: x => x.ReporterId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Follows",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    FollowerId = table.Column<Guid>(type: "uuid", nullable: false),
                    FolloweeId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Follows", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Follows_AspNetUsers_FolloweeId",
                        column: x => x.FolloweeId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Follows_AspNetUsers_FollowerId",
                        column: x => x.FollowerId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Friendships",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RequesterId = table.Column<Guid>(type: "uuid", nullable: false),
                    AddresseeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    AcceptedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Friendships", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Friendships_AspNetUsers_AddresseeId",
                        column: x => x.AddresseeId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Friendships_AspNetUsers_RequesterId",
                        column: x => x.RequesterId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "RefreshTokens",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    TokenHash = table.Column<string>(type: "character(64)", unicode: false, fixedLength: true, maxLength: 64, nullable: false),
                    FamilyId = table.Column<Guid>(type: "uuid", nullable: false),
                    ExpiresAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    RevokedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ReplacedByTokenId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RefreshTokens", x => x.Id);
                    table.ForeignKey(
                        name: "FK_RefreshTokens_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "UserProfiles",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Username = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    DisplayName = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    Bio = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    AvatarUrl = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    AvatarStorageId = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserProfiles", x => x.Id);
                    table.ForeignKey(
                        name: "FK_UserProfiles_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "FavoriteSpots",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    SpotId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FavoriteSpots", x => x.Id);
                    table.ForeignKey(
                        name: "FK_FavoriteSpots_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_FavoriteSpots_SurfSpots_SpotId",
                        column: x => x.SpotId,
                        principalTable: "SurfSpots",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SpotForecastHours",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SpotId = table.Column<Guid>(type: "uuid", nullable: false),
                    TimeUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    WaveHeightM = table.Column<double>(type: "double precision", nullable: true),
                    WavePeriodS = table.Column<double>(type: "double precision", nullable: true),
                    WaveDirectionDeg = table.Column<double>(type: "double precision", nullable: true),
                    SwellHeightM = table.Column<double>(type: "double precision", nullable: true),
                    SwellPeriodS = table.Column<double>(type: "double precision", nullable: true),
                    SwellDirectionDeg = table.Column<double>(type: "double precision", nullable: true),
                    WindSpeedKmh = table.Column<double>(type: "double precision", nullable: true),
                    WindDirectionDeg = table.Column<double>(type: "double precision", nullable: true),
                    WindGustKmh = table.Column<double>(type: "double precision", nullable: true),
                    SeaLevelM = table.Column<double>(type: "double precision", nullable: true),
                    Source = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    FetchedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SpotForecastHours", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SpotForecastHours_SurfSpots_SpotId",
                        column: x => x.SpotId,
                        principalTable: "SurfSpots",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SurfSessions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    SpotId = table.Column<Guid>(type: "uuid", nullable: false),
                    Sequence = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    StartedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    DurationMinutes = table.Column<int>(type: "integer", nullable: true),
                    WaveHeightM = table.Column<double>(type: "double precision", nullable: true),
                    Caption = table.Column<string>(type: "character varying(2200)", maxLength: 2200, nullable: true),
                    Visibility = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Conditions_WaveHeightM = table.Column<double>(type: "double precision", nullable: true),
                    Conditions_WavePeriodS = table.Column<double>(type: "double precision", nullable: true),
                    Conditions_WaveDirectionDeg = table.Column<double>(type: "double precision", nullable: true),
                    Conditions_SwellHeightM = table.Column<double>(type: "double precision", nullable: true),
                    Conditions_SwellPeriodS = table.Column<double>(type: "double precision", nullable: true),
                    Conditions_SwellDirectionDeg = table.Column<double>(type: "double precision", nullable: true),
                    Conditions_WindSpeedKmh = table.Column<double>(type: "double precision", nullable: true),
                    Conditions_WindDirectionDeg = table.Column<double>(type: "double precision", nullable: true),
                    Conditions_WindKind = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: true),
                    Conditions_SeaLevelM = table.Column<double>(type: "double precision", nullable: true),
                    Conditions_EnergyJm2 = table.Column<double>(type: "double precision", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SurfSessions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SurfSessions_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_SurfSessions_SurfSpots_SpotId",
                        column: x => x.SpotId,
                        principalTable: "SurfSpots",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "Notifications",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RecipientId = table.Column<Guid>(type: "uuid", nullable: false),
                    ActorId = table.Column<Guid>(type: "uuid", nullable: true),
                    Type = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    SessionId = table.Column<Guid>(type: "uuid", nullable: true),
                    CommentId = table.Column<Guid>(type: "uuid", nullable: true),
                    Score = table.Column<decimal>(type: "numeric(3,1)", precision: 3, scale: 1, nullable: true),
                    SpotSlug = table.Column<string>(type: "character varying(140)", maxLength: 140, nullable: true),
                    TargetTimeUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    WaveHeightM = table.Column<double>(type: "double precision", nullable: true),
                    WindKind = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: true),
                    ReadAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Notifications", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Notifications_AspNetUsers_ActorId",
                        column: x => x.ActorId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Notifications_AspNetUsers_RecipientId",
                        column: x => x.RecipientId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Notifications_SurfSessions_SessionId",
                        column: x => x.SessionId,
                        principalTable: "SurfSessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SessionComments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SessionId = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Text = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ParentCommentId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SessionComments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SessionComments_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_SessionComments_SessionComments_ParentCommentId",
                        column: x => x.ParentCommentId,
                        principalTable: "SessionComments",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_SessionComments_SurfSessions_SessionId",
                        column: x => x.SessionId,
                        principalTable: "SurfSessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SessionLikes",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SessionId = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SessionLikes", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SessionLikes_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_SessionLikes_SurfSessions_SessionId",
                        column: x => x.SessionId,
                        principalTable: "SurfSessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SessionPhotos",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SessionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Url = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    StorageId = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    Order = table.Column<int>(type: "integer", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SessionPhotos", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SessionPhotos_SurfSessions_SessionId",
                        column: x => x.SessionId,
                        principalTable: "SurfSessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SessionScores",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SessionId = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Score = table.Column<decimal>(type: "numeric(3,1)", precision: 3, scale: 1, nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SessionScores", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SessionScores_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_SessionScores_SurfSessions_SessionId",
                        column: x => x.SessionId,
                        principalTable: "SurfSessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CommentLikes",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CommentId = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CommentLikes", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CommentLikes_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_CommentLikes_SessionComments_CommentId",
                        column: x => x.CommentId,
                        principalTable: "SessionComments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "SurfSpots",
                columns: new[] { "Id", "BeachFacingDeg", "Country", "CreatedAtUtc", "Description", "ForecastLatitude", "ForecastLongitude", "Latitude", "Longitude", "Name", "Region", "Slug" },
                values: new object[,]
                {
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000003"), 180.0, "Brasil", new DateTime(2026, 12, 15, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.793113900000002, -45.557212399999997, "Maresias", "São Sebastião, SP", "maresias" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000004"), 110.0, "Brasil", new DateTime(2026, 12, 15, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.401146900000001, -45.001301300000002, "Itamambuca", "Ubatuba, SP", "itamambuca" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000005"), 95.0, "Brasil", new DateTime(2026, 12, 15, 0, 0, 0, 0, DateTimeKind.Utc), null, -27.640000000000001, -48.350000000000001, -27.634280499999999, -48.454351699999997, "Joaquina", "Florianópolis, SC", "joaquina" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000006"), 170.0, "Brasil", new DateTime(2026, 12, 15, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -22.9359818, -42.482545700000003, "Itaúna", "Saquarema, RJ", "itauna" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000007"), 225.0, "Brasil", new DateTime(2026, 12, 17, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.9180815, -45.344222799999997, "Bonete", "Ilhabela, SP", "bonete" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000008"), 139.0, "Brasil", new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), null, -24.0, -46.0, -23.910129999999999, -46.164458600000003, "São Pedro", "Guarujá, SP", "sao-pedro" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000009"), 149.0, "Brasil", new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -24.014329499999999, -46.272582200000002, "Tombo", "Guarujá, SP", "tombo" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000a"), 151.0, "Brasil", new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.999311899999999, -46.258419500000002, "Pitangueiras", "Guarujá, SP", "pitangueiras" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000b"), 104.0, "Brasil", new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), null, -24.0, -46.0, -23.9663842, -46.183905099999997, "Pernambuco", "Guarujá, SP", "pernambuco" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000c"), 124.0, "Brasil", new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), null, -24.0, -46.0, -23.866797300000002, -46.133754799999998, "Praia Branca", "Guarujá, SP", "praia-branca" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000d"), 80.0, "Brasil", new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), null, -24.0, -46.0, -23.902619300000001, -46.152342699999998, "Iporanga", "Guarujá, SP", "iporanga" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000e"), 185.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.769269999999999, -45.738390000000003, "Juquehy", "São Sebastião, SP", "juquehy" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000f"), 170.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.778030000000001, -45.652799999999999, "Camburi", "São Sebastião, SP", "camburi" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000010"), 245.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.802800000000001, -45.552669999999999, "Paúba", "São Sebastião, SP", "pauba" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000011"), 121.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, -24.0, -46.0, -23.84686, -46.129080000000002, "Enseada", "Bertioga, SP", "enseada-bertioga" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000012"), 156.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.809000000000001, -46.019939999999998, "Riviera", "Bertioga, SP", "riviera" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000013"), 153.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.789200000000001, -45.983089999999997, "Itaguaré", "Bertioga, SP", "itaguare" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000014"), 140.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.417390000000001, -45.035380000000004, "Vermelha do Norte", "Ubatuba, SP", "vermelha-do-norte" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000015"), 137.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.463529999999999, -45.049140000000001, "Vermelha do Centro", "Ubatuba, SP", "vermelha-do-centro" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000016"), 136.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.472660000000001, -45.065649999999998, "Praia Grande", "Ubatuba, SP", "praia-grande-ubatuba" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000017"), 150.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -24.194500000000001, -46.798180000000002, "Praia do Sonho", "Itanhaém, SP", "praia-do-sonho" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000018"), 183.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -24.014389999999999, -46.413829999999997, "Boqueirão", "Praia Grande, SP", "boqueirao" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000019"), 188.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.776900000000001, -45.674500000000002, "Baleia", "São Sebastião, SP", "baleia" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000001a"), 175.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.760110000000001, -45.837499999999999, "Boracéia", "Bertioga, SP", "boraceia" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000001b"), 126.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -24.007439999999999, -46.267569999999999, "Astúrias", "Guarujá, SP", "asturias" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000001c"), 169.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.989360000000001, -46.225459999999998, "Enseada", "Guarujá, SP", "enseada-guaruja" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000001d"), 177.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.9712, -46.350000000000001, "Quebra-Mar", "Santos, SP", "quebra-mar" }
                });

            migrationBuilder.CreateIndex(
                name: "IX_AspNetRoleClaims_RoleId",
                table: "AspNetRoleClaims",
                column: "RoleId");

            migrationBuilder.CreateIndex(
                name: "RoleNameIndex",
                table: "AspNetRoles",
                column: "NormalizedName",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AspNetUserClaims_UserId",
                table: "AspNetUserClaims",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_AspNetUserLogins_UserId",
                table: "AspNetUserLogins",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_AspNetUserRoles_RoleId",
                table: "AspNetUserRoles",
                column: "RoleId");

            migrationBuilder.CreateIndex(
                name: "EmailIndex",
                table: "AspNetUsers",
                column: "NormalizedEmail");

            migrationBuilder.CreateIndex(
                name: "UserNameIndex",
                table: "AspNetUsers",
                column: "NormalizedUserName",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CommentLikes_CommentId_UserId",
                table: "CommentLikes",
                columns: new[] { "CommentId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CommentLikes_UserId",
                table: "CommentLikes",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_ContentReports_ReporterId_TargetType_TargetId",
                table: "ContentReports",
                columns: new[] { "ReporterId", "TargetType", "TargetId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_FavoriteSpots_SpotId",
                table: "FavoriteSpots",
                column: "SpotId");

            migrationBuilder.CreateIndex(
                name: "IX_FavoriteSpots_UserId_SpotId",
                table: "FavoriteSpots",
                columns: new[] { "UserId", "SpotId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Follows_FolloweeId",
                table: "Follows",
                column: "FolloweeId");

            migrationBuilder.CreateIndex(
                name: "IX_Follows_FollowerId_FolloweeId",
                table: "Follows",
                columns: new[] { "FollowerId", "FolloweeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Friendships_AddresseeId_Status",
                table: "Friendships",
                columns: new[] { "AddresseeId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_Friendships_RequesterId_AddresseeId",
                table: "Friendships",
                columns: new[] { "RequesterId", "AddresseeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Notifications_ActorId",
                table: "Notifications",
                column: "ActorId");

            migrationBuilder.CreateIndex(
                name: "IX_Notifications_CommentId",
                table: "Notifications",
                column: "CommentId");

            migrationBuilder.CreateIndex(
                name: "IX_Notifications_RecipientId_CreatedAtUtc",
                table: "Notifications",
                columns: new[] { "RecipientId", "CreatedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_Notifications_RecipientId_ReadAtUtc",
                table: "Notifications",
                columns: new[] { "RecipientId", "ReadAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_Notifications_SessionId",
                table: "Notifications",
                column: "SessionId");

            migrationBuilder.CreateIndex(
                name: "IX_RefreshTokens_FamilyId",
                table: "RefreshTokens",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_RefreshTokens_TokenHash",
                table: "RefreshTokens",
                column: "TokenHash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_RefreshTokens_UserId",
                table: "RefreshTokens",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_SessionComments_ParentCommentId",
                table: "SessionComments",
                column: "ParentCommentId");

            migrationBuilder.CreateIndex(
                name: "IX_SessionComments_SessionId_CreatedAtUtc",
                table: "SessionComments",
                columns: new[] { "SessionId", "CreatedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_SessionComments_UserId",
                table: "SessionComments",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_SessionLikes_SessionId_UserId",
                table: "SessionLikes",
                columns: new[] { "SessionId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SessionLikes_UserId",
                table: "SessionLikes",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_SessionPhotos_SessionId_Order",
                table: "SessionPhotos",
                columns: new[] { "SessionId", "Order" });

            migrationBuilder.CreateIndex(
                name: "IX_SessionScores_SessionId_UserId",
                table: "SessionScores",
                columns: new[] { "SessionId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SessionScores_UserId",
                table: "SessionScores",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_SpotForecastHours_SpotId_TimeUtc",
                table: "SpotForecastHours",
                columns: new[] { "SpotId", "TimeUtc" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SurfSessions_Sequence",
                table: "SurfSessions",
                column: "Sequence",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SurfSessions_SpotId",
                table: "SurfSessions",
                column: "SpotId");

            migrationBuilder.CreateIndex(
                name: "IX_SurfSessions_UserId_Sequence",
                table: "SurfSessions",
                columns: new[] { "UserId", "Sequence" });

            migrationBuilder.CreateIndex(
                name: "IX_SurfSessions_Visibility_Sequence",
                table: "SurfSessions",
                columns: new[] { "Visibility", "Sequence" });

            migrationBuilder.CreateIndex(
                name: "IX_SurfSpots_Slug",
                table: "SurfSpots",
                column: "Slug",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserProfiles_UserId",
                table: "UserProfiles",
                column: "UserId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserProfiles_Username",
                table: "UserProfiles",
                column: "Username",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AspNetRoleClaims");

            migrationBuilder.DropTable(
                name: "AspNetUserClaims");

            migrationBuilder.DropTable(
                name: "AspNetUserLogins");

            migrationBuilder.DropTable(
                name: "AspNetUserRoles");

            migrationBuilder.DropTable(
                name: "AspNetUserTokens");

            migrationBuilder.DropTable(
                name: "CommentLikes");

            migrationBuilder.DropTable(
                name: "ContentReports");

            migrationBuilder.DropTable(
                name: "FavoriteSpots");

            migrationBuilder.DropTable(
                name: "Follows");

            migrationBuilder.DropTable(
                name: "Friendships");

            migrationBuilder.DropTable(
                name: "Notifications");

            migrationBuilder.DropTable(
                name: "RefreshTokens");

            migrationBuilder.DropTable(
                name: "SessionLikes");

            migrationBuilder.DropTable(
                name: "SessionPhotos");

            migrationBuilder.DropTable(
                name: "SessionScores");

            migrationBuilder.DropTable(
                name: "SpotForecastHours");

            migrationBuilder.DropTable(
                name: "UserProfiles");

            migrationBuilder.DropTable(
                name: "AspNetRoles");

            migrationBuilder.DropTable(
                name: "SessionComments");

            migrationBuilder.DropTable(
                name: "SurfSessions");

            migrationBuilder.DropTable(
                name: "AspNetUsers");

            migrationBuilder.DropTable(
                name: "SurfSpots");
        }
    }
}
