package com.example.wagetool.service;

import com.example.wagetool.model.Employee;
import com.example.wagetool.repository.EmployeeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

import java.util.Arrays;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class EmployeeServiceTest {

    @Mock
    private EmployeeRepository repository;

    @InjectMocks
    private EmployeeService service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void findAllReturnsList() {
        when(repository.findAll()).thenReturn(Arrays.asList(
                new Employee("Alice", 10.0),
                new Employee("Bob", 12.0)));
        assertThat(service.findAll()).hasSize(2);
        verify(repository).findAll();
    }

    @Test
    void saveDelegatesToRepository() {
        Employee e = new Employee("Charlie", 15.0);
        when(repository.save(e)).thenReturn(e);
        assertThat(service.save(e)).isEqualTo(e);
        verify(repository).save(e);
    }

    @Test
    void findByIdWhenNotFound() {
        when(repository.findById(1L)).thenReturn(Optional.empty());
        assertThat(service.findById(1L)).isEmpty();
    }

    @Test
    void deleteByIdCallsRepository() {
        service.deleteById(5L);
        verify(repository).deleteById(5L);
    }
}
