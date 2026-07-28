namespace Nexus.Kernel;

/// <summary>
/// Railway-oriented programming Result pattern for explicit error handling without exceptions.
/// </summary>
public class Result
{
    public bool IsSuccess { get; }
    public bool IsFailure => !IsSuccess;
    public string? Error { get; }

    protected Result(bool success, string? error)
    {
        if (success && error is not null)
            throw new ArgumentException("A successful result cannot contain an error.");
        if (!success && error is null)
            throw new ArgumentException("A failed result must contain an error message.");

        IsSuccess = success;
        Error = error;
    }

    public static Result Success() => new(true, null);
    public static Result<TValue> Success<TValue>(TValue value) => new(value, true, null);
    public static Result Failure(string error) => new(false, error);
    public static Result<TValue> Failure<TValue>(string error) => new(default!, false, error);

    public TResult Match<TResult>(Func<TResult> onSuccess, Func<string, TResult> onFailure)
        => IsSuccess ? onSuccess() : onFailure(Error!);
}

/// <summary>
/// Generic Result carrying a value on success.
/// </summary>
public class Result<TValue> : Result
{
    public TValue Value { get; }

    internal Result(TValue value, bool success, string? error)
        : base(success, error)
    {
        Value = value;
    }

    public TResult Match<TResult>(Func<TValue, TResult> onSuccess, Func<string, TResult> onFailure)
        => IsSuccess ? onSuccess(Value) : onFailure(Error!);
}
