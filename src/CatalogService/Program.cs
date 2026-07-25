var builder = WebApplication.CreateSlimBuilder(args);

// TODO: Register Catalog-specific dependencies (EF Core, MediatR handlers, event consumers)
builder.Services.AddEndpointsApiExplorer(); // Minimal API style currently...

var app = builder.Build();

app.MapGet("/", () => Results.Ok("Catalog Service Running")); 

app.Run();