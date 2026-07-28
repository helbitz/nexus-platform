namespace Nexus.Kernel;

/// <summary>
/// Marker interface for domain value objects that require validation.
/// </summary>
public interface IValueObject<TSelf> where TSelf : IValueObject<TSelf>
{
    void Validate();
}
